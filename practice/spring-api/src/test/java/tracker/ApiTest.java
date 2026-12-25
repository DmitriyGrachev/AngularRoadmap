package tracker;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;

import com.jayway.jsonpath.JsonPath;
import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.springframework.web.context.WebApplicationContext;
import tracker.panel.StartingData;
import tracker.session.Account;

/** Общее для проверок уроков: приложение целиком, начальные данные и запросы от имени Ольги. */
@SpringBootTest
abstract class ApiTest {
    static final Account OLGA = new Account("olga", "Ольга Климова", "ADMIN", "");
    static final Account IVAN = new Account("ivan", "Иван Серов", "USER", "");

    @Autowired WebApplicationContext context;
    @Autowired StartingData data;

    @BeforeEach
    void startAgain() { data.reset(); }

    /** Вошедший человек с верной меткой CSRF. Пока безопасность не настроена, это ничему не мешает. */
    MockMvcTester as(Account who) {
        return MockMvcTester.from(context, builder -> builder.apply(springSecurity()).defaultRequest(MockMvcRequestBuilders.get("/").with(user(who)).with(csrf())).build());
    }

    MvcTestResult send(HttpMethod method, String path, String body) { return send(OLGA, method, path, body); }

    MvcTestResult send(Account who, HttpMethod method, String path, String body) {
        var request = as(who).method(method).uri(path);
        return (body == null ? request : request.contentType(MediaType.APPLICATION_JSON).content(body.getBytes(StandardCharsets.UTF_8))).exchange();
    }

    MvcTestResult get(String path) { return send(HttpMethod.GET, path, null); }

    static String text(MvcTestResult answer) {
        try {
            return answer.getResponse().getContentAsString(StandardCharsets.UTF_8);
        } catch (UnsupportedEncodingException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    /** Поле ответа или null, если его нет. */
    static <T> T read(MvcTestResult answer, String path) {
        try {
            return JsonPath.read(text(answer), path);
        } catch (RuntimeException absent) {
            return null;
        }
    }
}
