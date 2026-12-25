package tracker;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@DisplayName("w18-01. Отказы по договору")
@Import(ProblemsTest.Broken.class)
class ProblemsTest extends ApiTest {
    /** Место, где что-то ломается по-настоящему. */
    @RestController
    static class Broken {
        @GetMapping("/api/broken")
        String broken() { throw new IllegalStateException("select * from accounts where password = 'olga123'"); }
    }

    @Test
    @DisplayName("Правила из аннотаций: названы все поля сразу")
    void annotations() {
        MvcTestResult answer = send(HttpMethod.POST, "/api/issues", "{\"title\":\"ab\"}");
        problem(answer, 400, "urn:tracker:invalid", "Проверьте поля.");
        assertThat(errors(answer)).as("errors: по записи { field, message } на каждое поле").containsOnly(
            Map.entry("title", "От 3 до 120 символов без пробелов по краям."),
            Map.entry("priority", "Выберите LOW, MEDIUM или HIGH."));
    }

    @Test
    @DisplayName("Строка списка: в пути есть её номер")
    void row() {
        MvcTestResult answer = send(HttpMethod.PUT, "/api/issues/ISS-001/steps", """
            {"items":[{"id":null,"title":"Первый","minutes":10,"done":false},{"id":null,"title":"Второй","minutes":500,"done":false}]}""");
        problem(answer, 400, "urn:tracker:invalid", "Проверьте поля.");
        assertThat(errors(answer)).as("errors").containsOnly(Map.entry("items[1].minutes", "Шаг длиннее рабочего дня. Разбейте его на части."));
    }

    @Test
    @DisplayName("Правило из сервиса выглядит так же, как правило из аннотации")
    void rule() {
        MvcTestResult answer = send(HttpMethod.POST, "/api/issues", "{\"title\":\"Зависает страница со ста заявками\",\"priority\":\"LOW\"}");
        problem(answer, 400, "urn:tracker:invalid", "Проверьте поля.");
        assertThat(errors(answer)).as("errors").containsOnly(Map.entry("title", "Заявка с таким названием уже есть."));
    }

    @Test
    @DisplayName("Нет такой заявки: 404")
    void absent() {
        problem(get("/api/issues/ISS-777"), 404, "urn:tracker:not-found", "Заявка не найдена.");
        problem(get("/api/issues/ISS-777/steps"), 404, "urn:tracker:not-found", "Заявка не найдена.");
    }

    @Test
    @DisplayName("Непонятный запрос: 400 без нашего type и без текста из библиотек")
    void unreadable() {
        for (MvcTestResult answer : List.of(send(HttpMethod.POST, "/api/issues", "{\"title\":"), send(HttpMethod.POST, "/api/issues", "{\"title\":\"Новая заявка\",\"priority\":\"NOPE\"}"))) {
            assertThat(answer.getResponse().getStatus()).as("статус: %s", text(answer)).isEqualTo(400);
            assertThat(this.<String>read(answer, "$.type")).as("type придуман для отказов, о которых договорились").isIn(null, "about:blank");
            assertThat(text(answer)).as("в ответе внутренности разбора").doesNotContain("jackson", "JSON parse", "Priority", "NOPE");
        }
    }

    @Test
    @DisplayName("Непонятный параметр адреса: поле названо, имена классов — нет")
    void parameter() {
        for (String query : new String[] { "status=NOPE", "page=x" }) {
            MvcTestResult answer = get("/api/issues?" + query);
            problem(answer, 400, "urn:tracker:invalid", "Проверьте поля.");
            assertThat(errors(answer)).as("errors для ?%s", query).containsOnly(Map.entry(query.split("=")[0], "Непонятное значение."));
        }
    }

    @Test
    @DisplayName("Неожиданная ошибка: 500, подробности остались в журнале")
    void unexpected() {
        MvcTestResult answer = get("/api/broken");
        assertThat(answer.getResponse().getStatus()).as("статус: %s", text(answer)).isEqualTo(500);
        assertThat(answer.getResponse().getContentType()).as("Content-Type").startsWith("application/problem+json");
        assertThat(text(answer)).as("текст исключения ушёл в браузер").doesNotContain("password", "IllegalState");
    }

    static void problem(MvcTestResult answer, int status, String type, String detail) {
        assertThat(answer.getResponse().getStatus()).as("статус, пришло: %s", text(answer)).isEqualTo(status);
        assertThat(answer.getResponse().getContentType()).as("Content-Type").startsWith("application/problem+json");
        assertThat(ApiTest.<String>read(answer, "$.type")).as("type, пришло: %s", text(answer)).isEqualTo(type);
        assertThat(ApiTest.<Integer>read(answer, "$.status")).as("status в теле").isEqualTo(status);
        assertThat(ApiTest.<String>read(answer, "$.detail")).as("detail").isEqualTo(detail);
    }

    private static List<Map.Entry<String, String>> errors(MvcTestResult answer) {
        List<Map<String, String>> errors = read(answer, "$.errors");
        return errors == null ? List.of() : errors.stream().map(error -> Map.entry(String.valueOf(error.get("field")), String.valueOf(error.get("message")))).toList();
    }
}
