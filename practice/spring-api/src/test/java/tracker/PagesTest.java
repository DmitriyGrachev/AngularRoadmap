package tracker;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** Вместо собранного трекера здесь две строки из src/test/resources/static. */
@DisplayName("w18-workshop. Страницы из того же jar")
class PagesTest extends ApiTest {
    @Test
    @DisplayName("Прямая ссылка на страницу трекера открывает index.html")
    void direct() {
        for (String path : new String[] { "/issues", "/issues/ISS-032", "/issues/ISS-032/steps", "/views/mine" }) page(path);
    }

    @Test
    @DisplayName("Файлы сборки отдаются как есть")
    void files() {
        MvcTestResult script = get("/main-ABCD1234.js");
        assertThat(script.getResponse().getStatus()).as("GET /main-ABCD1234.js").isEqualTo(200);
        assertThat(script.getResponse().getContentType()).as("Content-Type скрипта").contains("javascript");
    }

    @Test
    @DisplayName("Файла больше нет: 404, а не страница вместо скрипта")
    void gone() {
        MvcTestResult answer = get("/chunk-OLD00000.js");
        assertThat(answer.getResponse().getStatus()).as("GET /chunk-OLD00000.js").isEqualTo(404);
        assertThat(text(answer)).as("тело").doesNotContain("<!doctype html>");
    }

    @Test
    @DisplayName("Неизвестный адрес API: 404 и Problem Details, а не страница")
    void api() {
        MvcTestResult answer = get("/api/nothing");
        assertThat(answer.getResponse().getStatus()).as("GET /api/nothing").isEqualTo(404);
        assertThat(answer.getResponse().getContentType()).as("Content-Type").startsWith("application/problem+json");
    }

    private void page(String path) {
        MvcTestResult answer = get(path);
        assertThat(answer.getResponse().getStatus()).as("GET %s", path).isEqualTo(200);
        assertThat(text(answer)).as("GET %s", path).contains("Проверочная страница");
    }
}
