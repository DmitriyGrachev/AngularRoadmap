package tracker;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@DisplayName("w18-02. Версия заявки")
class VersionsTest extends ApiTest {
    private static final String ISSUE = "/api/issues/ISS-032";

    @Test
    @DisplayName("Версия есть в заявке и растёт с каждой правкой")
    void grows() {
        long first = version(get(ISSUE));
        MvcTestResult saved = change("\"title\":\"Новое название\"", first);
        assertThat(saved.getResponse().getStatus()).as("правка с верной версией: %s", text(saved)).isEqualTo(200);
        assertThat(version(saved)).as("версия в ответе на правку: сохранять можно и второй раз подряд").isGreaterThan(first).isEqualTo(version(get(ISSUE)));
        assertThat(this.<Object>read(get("/api/issues?size=1"), "$.items[0].version")).as("версия в списке").isNotNull();
    }

    @Test
    @DisplayName("Прежняя версия: 409, правка не записана, в ответе — то, что сейчас")
    void stale() {
        long seen = version(get(ISSUE));
        change("\"priority\":\"LOW\"", seen);
        MvcTestResult late = change("\"title\":\"Опоздавшее название\"", seen);
        ProblemsTest.problem(late, 409, "urn:tracker:conflict", "Пока вы правили, это изменил кто-то другой.");
        assertThat(this.<String>read(late, "$.current.priority")).as("current.priority").isEqualTo("LOW");
        assertThat(this.<Integer>read(late, "$.current.version")).as("current.version: с ней можно повторить").isEqualTo((int) version(get(ISSUE)));
        assertThat(this.<String>read(get(ISSUE), "$.title")).as("название в базе").isEqualTo("Зависает страница со ста заявками");
    }

    @Test
    @DisplayName("Без версии: 400 с ошибкой поля version")
    void missing() {
        MvcTestResult answer = send(HttpMethod.PATCH, ISSUE, "{\"title\":\"Без версии\"}");
        ProblemsTest.problem(answer, 400, "urn:tracker:invalid", "Проверьте поля.");
        assertThat(this.<String>read(answer, "$.errors[0].field")).as("errors[0].field").isEqualTo("version");
    }

    @Test
    @DisplayName("Восемь правок в один миг: одна записана, остальные получили 409, а не 500")
    void together() throws Exception {
        try (ExecutorService threads = Executors.newFixedThreadPool(8)) {
            for (int round = 0; round < 6; round++) {
                long seen = version(get(ISSUE));
                CountDownLatch start = new CountDownLatch(1);
                List<Future<Integer>> answers = new ArrayList<>();
                for (int each = 0; each < 8; each++) {
                    String title = "Круг " + round + ", правка " + each;
                    answers.add(threads.submit(() -> {
                        start.await();
                        return change("\"title\":\"" + title + "\"", seen).getResponse().getStatus();
                    }));
                }
                start.countDown();
                List<Integer> statuses = new ArrayList<>();
                for (Future<Integer> answer : answers) statuses.add(answer.get());
                assertThat(statuses).as("ответы восьми одновременных правок").containsOnlyOnce(200).containsOnly(200, 409);
                assertThat(version(get(ISSUE))).as("записана одна правка").isEqualTo(seen + 1);
            }
        }
    }

    private MvcTestResult change(String field, long version) { return send(HttpMethod.PATCH, ISSUE, "{" + field + ",\"version\":" + version + "}"); }

    private long version(MvcTestResult answer) {
        Number version = read(answer, "$.version");
        assertThat(version).as("version в ответе: %s", text(answer)).isNotNull();
        return version.longValue();
    }
}
