package tracker;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import tracker.panel.StartingData;

/** Настоящий сервер и клиент, который ведёт себя как браузер с Angular: хранит cookie и повторяет метку в заголовке. */
@DisplayName("w18-03. Вход, метка CSRF и права")
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
class SecurityTest {
    @LocalServerPort int port;
    @Autowired StartingData data;

    private final CookieManager cookies = new CookieManager();
    private final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).followRedirects(HttpClient.Redirect.NEVER).build();

    @BeforeEach
    void startAgain() { data.reset(); }

    @Test
    @DisplayName("Никто не вошёл: 401 с телом по договору, а не страница входа")
    void anonymous() {
        for (String path : new String[] { "/api/issues", "/api/issues/ISS-032", "/api/events", "/api/session" }) {
            HttpResponse<String> answer = send("GET", path, null, true);
            assertThat(answer.statusCode()).as("GET %s: %s", path, answer.body()).isEqualTo(401);
            assertThat(answer.body()).as("GET %s", path).contains("urn:tracker:unauthorized", "Войдите, чтобы продолжить.");
        }
    }

    @Test
    @DisplayName("Метку получают первым же запросом, вход без неё не пройдёт")
    void token() {
        send("GET", "/api/session", null, true);
        assertThat(cookie("XSRF-TOKEN")).as("cookie XSRF-TOKEN после первого GET").isNotNull();
        assertThat(cookie("XSRF-TOKEN").isHttpOnly()).as("XSRF-TOKEN должна читать страница").isFalse();
        HttpResponse<String> answer = send("POST", "/api/session", OLGA, false);
        assertThat(answer.statusCode()).as("вход без X-XSRF-TOKEN").isEqualTo(403);
        assertThat(answer.body()).as("почему отказ").contains("urn:tracker:csrf");
    }

    @Test
    @DisplayName("Неверный пароль: 401, и текст не говорит, что именно неверно")
    void wrong() {
        send("GET", "/api/session", null, true);
        for (String given : new String[] { "{\"login\":\"olga\",\"password\":\"нет\"}", "{\"login\":\"nobody\",\"password\":\"нет\"}" }) {
            HttpResponse<String> answer = send("POST", "/api/session", given, true);
            assertThat(answer.statusCode()).as("вход").isEqualTo(401);
            assertThat(answer.body()).as("вход").contains("Неверный логин или пароль.");
        }
    }

    @Test
    @DisplayName("После входа новые и номер сессии, и метка: запись проходит сразу")
    void signIn() {
        send("GET", "/api/session", null, true);
        assertThat(cookie("XSRF-TOKEN")).as("cookie XSRF-TOKEN после первого GET").isNotNull();
        String before = cookie("XSRF-TOKEN").getValue();
        assertThat(send("POST", "/api/session", OLGA, true).body()).as("вход").contains("Ольга Климова");
        assertThat(cookie("SESSION")).as("cookie SESSION").isNotNull();
        assertThat(cookie("SESSION").isHttpOnly()).as("SESSION страница читать не должна").isTrue();
        assertThat(cookie("XSRF-TOKEN").getValue()).as("метка после входа").isNotBlank().isNotEqualTo(before);
        HttpResponse<String> saved = send("POST", "/api/issues", "{\"title\":\"Сразу после входа\",\"priority\":\"LOW\"}", true);
        assertThat(saved.statusCode()).as("первая запись после входа: %s", saved.body()).isEqualTo(201);
    }

    @Test
    @DisplayName("Запись без метки: 403, хотя сессия верная")
    void forged() {
        signIn(OLGA);
        HttpResponse<String> answer = send("DELETE", "/api/issues/ISS-001", null, false);
        assertThat(answer.statusCode()).as("DELETE без X-XSRF-TOKEN").isEqualTo(403);
        assertThat(answer.body()).as("почему отказ").contains("urn:tracker:csrf");
        assertThat(send("GET", "/api/issues/ISS-001", null, true).statusCode()).as("заявка на месте").isEqualTo(200);
    }

    @Test
    @DisplayName("Удаляет только администратор")
    void rights() {
        signIn(IVAN);
        HttpResponse<String> answer = send("DELETE", "/api/issues/ISS-001", null, true);
        assertThat(answer.statusCode()).as("Иван удаляет").isEqualTo(403);
        assertThat(answer.body()).as("почему отказ").contains("urn:tracker:forbidden", "Недостаточно прав.");
        signIn(OLGA);
        assertThat(send("DELETE", "/api/issues/ISS-001", null, true).statusCode()).as("Ольга удаляет").isEqualTo(204);
    }

    @Test
    @DisplayName("После выхода сессии нет и на сервере")
    void signOut() {
        signIn(OLGA);
        String session = cookie("SESSION").getValue();
        assertThat(send("DELETE", "/api/session", null, true).statusCode()).as("выход").isEqualTo(204);
        HttpResponse<String> old = exchange(HttpRequest.newBuilder(uri("/api/issues")).header("Cookie", "SESSION=" + session).build(), HttpClient.newHttpClient());
        assertThat(old.statusCode()).as("старый номер сессии").isEqualTo(401);
    }

    @Test
    @DisplayName("Страница открыта всем: без неё не увидеть и форму входа")
    void page() {
        assertThat(send("GET", "/main.js", null, true).statusCode()).as("файл сборки, которого нет: 404, но не 401").isEqualTo(404);
    }

    private static final String OLGA = "{\"login\":\"olga\",\"password\":\"olga123\"}", IVAN = "{\"login\":\"ivan\",\"password\":\"ivan123\"}";

    private void signIn(String who) {
        send("GET", "/api/session", null, true);
        assertThat(send("POST", "/api/session", who, true).statusCode()).as("вход").isEqualTo(200);
    }

    private HttpResponse<String> send(String method, String path, String body, boolean token) {
        HttpRequest.Builder request = HttpRequest.newBuilder(uri(path)).method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        if (body != null) request.header("Content-Type", "application/json");
        if (token && !method.equals("GET") && cookie("XSRF-TOKEN") != null) request.header("X-XSRF-TOKEN", cookie("XSRF-TOKEN").getValue());
        return exchange(request.build(), http);
    }

    private static HttpResponse<String> exchange(HttpRequest request, HttpClient client) {
        try {
            return client.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (IOException | InterruptedException error) {
            throw new IllegalStateException(error);
        }
    }

    private URI uri(String path) { return URI.create("http://127.0.0.1:" + port + path); }

    private HttpCookie cookie(String name) { return cookies.getCookieStore().getCookies().stream().filter(cookie -> cookie.getName().equals(name)).findFirst().orElse(null); }
}
