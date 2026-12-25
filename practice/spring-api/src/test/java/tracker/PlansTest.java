package tracker;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@DisplayName("w18-workshop. Версия плана")
class PlansTest extends ApiTest {
    private static final String STEPS = "/api/issues/ISS-032/steps", EMPTY = "/api/issues/ISS-001/steps";

    @Test
    @DisplayName("Версия плана растёт, даже если отметили один шаг")
    void grows() {
        long first = version(get(STEPS));
        MvcTestResult saved = replace(STEPS, String.valueOf(first), "{\"id\":\"s-1\",\"title\":\"Повторить на старом ноутбуке\",\"minutes\":30,\"done\":false}");
        assertThat(saved.getResponse().getStatus()).as("план с верной версией: %s", text(saved)).isEqualTo(200);
        assertThat(version(saved)).as("версия в ответе").isGreaterThan(first).isEqualTo(version(get(STEPS)));
        assertThat(this.<Integer>read(get("/api/issues/ISS-032"), "$.version")).as("версия самой заявки: план её не трогает").isEqualTo(0);
    }

    @Test
    @DisplayName("План, который успели изменить: 409 и весь нынешний план в current")
    void stale() {
        long seen = version(get(STEPS));
        replace(STEPS, String.valueOf(seen), row("Шаг коллеги"));
        MvcTestResult late = replace(STEPS, String.valueOf(seen), row("Мой шаг"));
        ProblemsTest.problem(late, 409, "urn:tracker:conflict", "Пока вы правили, это изменил кто-то другой.");
        assertThat(this.<List<String>>read(late, "$.current.items[*].title")).as("current.items").containsExactly("Шаг коллеги");
        assertThat(this.<Integer>read(late, "$.current.version")).as("current.version").isEqualTo((int) version(get(STEPS)));
        assertThat(this.<List<String>>read(get(STEPS), "$.items[*].title")).as("план в базе").containsExactly("Шаг коллеги");
    }

    @Test
    @DisplayName("Плана ещё нет: version равна null, и сохранить с null можно только первый раз")
    void first() {
        assertThat(text(get(EMPTY))).as("GET плана, которого нет").contains("\"version\":null", "\"items\":[]");
        assertThat(replace(EMPTY, "null", row("Первый")).getResponse().getStatus()).as("первое сохранение").isEqualTo(200);
        assertThat(replace(EMPTY, "null", row("Тоже первый")).getResponse().getStatus()).as("второе сохранение с version: null").isEqualTo(409);
    }

    @Test
    @DisplayName("Восемь человек составили первый план одновременно: записан один, 500 нет")
    void together() throws Exception {
        try (ExecutorService threads = Executors.newFixedThreadPool(8)) {
            for (String issue : List.of("ISS-001", "ISS-002", "ISS-003", "ISS-005", "ISS-006")) {
                String path = "/api/issues/" + issue + "/steps";
                CountDownLatch start = new CountDownLatch(1);
                List<Future<Integer>> answers = IntStream.range(0, 8).mapToObj(each -> threads.submit(() -> {
                    start.await();
                    return replace(path, "null", row("Шаг " + each)).getResponse().getStatus();
                })).toList();
                start.countDown();
                List<Integer> statuses = answers.stream().map(PlansTest::wait).toList();
                assertThat(statuses).as("ответы восьми человек").containsOnlyOnce(200).containsOnly(200, 409);
            }
        }
    }

    private static Integer wait(Future<Integer> answer) {
        try {
            return answer.get();
        } catch (Exception error) {
            throw new IllegalStateException(error);
        }
    }

    private static String row(String title) { return "{\"id\":null,\"title\":\"" + title + "\",\"minutes\":null,\"done\":false}"; }

    private MvcTestResult replace(String path, String version, String rows) { return send(HttpMethod.PUT, path, "{\"version\":" + version + ",\"items\":[" + rows + "]}"); }

    private long version(MvcTestResult answer) {
        Number version = read(answer, "$.version");
        assertThat(version).as("version в ответе: %s", text(answer)).isNotNull();
        return version.longValue();
    }
}
