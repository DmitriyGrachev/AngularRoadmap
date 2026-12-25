package tracker;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@DisplayName("w19-03. Доставка: кеш, CSP и отчёты о сбоях")
@ExtendWith(OutputCaptureExtension.class)
class DeliveryTest extends ApiTest {
    @Test
    @DisplayName("Файл с хешем в имени хранят год и не переспрашивают")
    void hashed() {
        String rule = header("/main-ABCD1234.js", HttpHeaders.CACHE_CONTROL);
        assertThat(rule).as("Cache-Control у main-ABCD1234.js").contains("max-age=31536000", "immutable", "public").doesNotContain("no-store", "no-cache");
    }

    @Test
    @DisplayName("Страницу каждый раз сверяют с сервером, по какому бы адресу её ни открыли")
    void page() {
        for (String path : new String[] { "/index.html", "/issues", "/issues/ISS-032" }) assertThat(header(path, HttpHeaders.CACHE_CONTROL)).as("Cache-Control у %s", path).isEqualTo("no-cache");
    }

    @Test
    @DisplayName("Откат: прежняя страница старше той, что помнит браузер, и всё равно приходит")
    void rollback() {
        assertThat(remembered("\"страница нового выпуска\"", Duration.ofHours(1)).getResponse().getStatus()).as("GET /issues от браузера, который помнит страницу нового выпуска").isEqualTo(200);
        String tag = header("/issues", HttpHeaders.ETAG);
        if (tag != null) assertThat(remembered(tag, Duration.ZERO).getResponse().getStatus()).as("страница та же: тело слать незачем").isEqualTo(304);
    }

    @Test
    @DisplayName("Файла прежней версии нет: 404, и этот ответ никто не запоминает")
    void gone() {
        MvcTestResult answer = get("/chunk-OLD00000.js");
        assertThat(answer.getResponse().getStatus()).as("GET /chunk-OLD00000.js").isEqualTo(404);
        assertThat(answer.getResponse().getHeader(HttpHeaders.CACHE_CONTROL)).as("Cache-Control у 404: завтра файл с этим именем может появиться").isNotNull().doesNotContain("immutable", "31536000");
    }

    @Test
    @DisplayName("CSP: скрипты только свои, в чужую рамку страница не встаёт")
    void policy() {
        String policy = header("/issues", "Content-Security-Policy");
        assertThat(policy).as("Content-Security-Policy у страницы").isNotNull();
        String scripts = directive(policy, "script-src") == null ? directive(policy, "default-src") : directive(policy, "script-src");
        assertThat(scripts).as("откуда брать скрипты: script-src или default-src").isNotNull().contains("'self'").doesNotContain("unsafe-inline", "unsafe-eval", "*", "http:", "https:", "data:");
        assertThat(directive(policy, "frame-ancestors")).as("frame-ancestors").contains("'none'");
        assertThat(directive(policy, "object-src")).as("object-src").contains("'none'");
        assertThat(directive(policy, "base-uri")).as("base-uri").isNotNull();
        assertThat(directive(policy, "style-src")).as("style-src: стили компонентов Angular вставляет сам").isNotNull().contains("'self'", "'unsafe-inline'");
    }

    @Test
    @DisplayName("Отчёт о сбое принимают у любого, без входа и без метки")
    void crash(CapturedOutput output) {
        MvcTestResult answer = report("{\"message\":\"TypeError: нет поля total\",\"stack\":\"в строке один\\nв строке два\",\"where\":\"/issues\",\"release\":\"ABCD1234\"}");
        assertThat(answer.getResponse().getStatus()).as("POST /api/crashes: %s", text(answer)).isEqualTo(204);
        assertThat(output.getOut()).as("журнал сервера").contains("TypeError: нет поля total", "/issues", "ABCD1234", "в строке два");
    }

    @Test
    @DisplayName("Адрес открыт всем, поэтому у отчёта есть предел")
    void limits() {
        assertThat(report("{\"message\":\"%s\"}".formatted("а".repeat(301))).getResponse().getStatus()).as("message из 301 знака").isEqualTo(400);
        assertThat(report("{\"message\":\"Сбой\",\"stack\":\"%s\"}".formatted("а".repeat(4001))).getResponse().getStatus()).as("stack из 4001 знака").isEqualTo(400);
        assertThat(report("{\"message\":\"Сбой\",\"where\":\"%s\"}".formatted("а".repeat(201))).getResponse().getStatus()).as("where из 201 знака").isEqualTo(400);
        assertThat(report("{\"message\":\"Сбой\",\"release\":\"%s\"}".formatted("а".repeat(21))).getResponse().getStatus()).as("release из 21 знака").isEqualTo(400);
        assertThat(report("{\"message\":\" \"}").getResponse().getStatus()).as("пустой message").isEqualTo(400);
        assertThat(report("{\"message\":\"%s\",\"stack\":\"%s\"}".formatted("а".repeat(300), "б".repeat(4000))).getResponse().getStatus()).as("ровно 300 и 4000").isEqualTo(204);
    }

    @Test
    @DisplayName("Чужой текст не подделает строку журнала")
    void forged(CapturedOutput output) {
        report("{\"message\":\"Сбой\\nERROR касса пуста\",\"stack\":\"раз\\nERROR склад пуст\",\"where\":\"/\\r\\nERROR все уволены\",\"release\":\"1\\nERROR версия\"}");
        assertThat(output.getOut().contains("касса пуста") && output.getOut().contains("склад пуст")).as("отчёт дошёл до журнала целиком").isTrue();
        assertThat(output.getOut().lines()).as("строки журнала").noneMatch(line -> line.startsWith("ERROR"));
    }

    /** Браузер присылает обратно только то, что получил: метку, дату или ничего. */
    private MvcTestResult remembered(String tag, Duration newer) {
        String date = header("/issues", HttpHeaders.LAST_MODIFIED);
        var request = as(OLGA).get().uri("/issues");
        if (header("/issues", HttpHeaders.ETAG) != null) request = request.header(HttpHeaders.IF_NONE_MATCH, tag);
        if (date != null) request = request.header(HttpHeaders.IF_MODIFIED_SINCE, ZonedDateTime.parse(date, DateTimeFormatter.RFC_1123_DATE_TIME).plus(newer).format(DateTimeFormatter.RFC_1123_DATE_TIME));
        return request.exchange();
    }

    private String header(String path, String name) { return get(path).getResponse().getHeader(name); }

    private static String directive(String policy, String name) {
        for (String part : policy.split(";")) if (part.strip().startsWith(name + " ")) return part.strip();
        return null;
    }

    private MvcTestResult report(String body) {
        return MockMvcTester.from(context, builder -> builder.apply(springSecurity()).build()).post().uri("/api/crashes")
            .contentType(MediaType.APPLICATION_JSON).content(body.getBytes(StandardCharsets.UTF_8)).exchange();
    }
}
