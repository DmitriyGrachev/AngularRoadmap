package tracker;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.Supplier;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.transaction.event.TransactionalEventListener;
import tracker.events.IssueEvent;
import tracker.session.Account;

/** Приёмка комментариев. Скопируйте файл в src/test/java/tracker. */
@DisplayName("w19-workshop. Комментарии")
class CommentsTest extends ApiTest {
    private static final String COMMENTS = "/api/issues/ISS-032/comments";

    /** Слышит то же, что поток /api/events: события, которые дождались записи в базу. */
    @TestConfiguration
    static class Heard {
        final List<IssueEvent> events = new CopyOnWriteArrayList<>();

        @TransactionalEventListener
        void hear(IssueEvent event) { events.add(event); }
    }

    @Autowired Heard heard;

    @Test
    @DisplayName("Список в порядке появления, автора называет сессия, а не тело запроса")
    void order() {
        MvcTestResult first = add(OLGA, "  Проверю на старом ноутбуке.  ");
        assertThat(first.getResponse().getStatus()).as("POST: %s", text(first)).isEqualTo(201);
        MvcTestResult second = send(IVAN, HttpMethod.POST, COMMENTS, "{\"text\":\"Вижу то же.\\nВторой день.\",\"author\":{\"login\":\"olga\",\"name\":\"Ольга Климова\"}}");
        assertThat(this.<Object>read(second, "$.author")).as("автор того, что написал Иван").hasToString("{login=ivan, name=Иван Серов}");

        MvcTestResult list = get(COMMENTS);
        assertThat(this.<List<String>>read(list, "$.items[*].text")).as("тексты по порядку, пробелы по краям срезаны").containsExactly("Проверю на старом ноутбуке.", "Вижу то же.\nВторой день.");
        assertThat(this.<Object>read(list, "$.items[0]")).as("в списке то же, что было в ответе на POST").isEqualTo(read(first, "$"));
        assertThat(this.<String>read(first, "$.createdAt")).as("createdAt").matches("\\d{4}-\\d\\d-\\d\\dT[\\d:.]+Z");
    }

    @Test
    @DisplayName("Комментариев нет: пустой список. Заявки нет: 404 по договору")
    void nothing() {
        assertThat(text(get("/api/issues/ISS-001/comments"))).as("заявка без комментариев").isEqualTo("{\"items\":[]}");
        ProblemsTest.problem(get("/api/issues/ISS-999/comments"), 404, "urn:tracker:not-found", "Заявка не найдена.");
        ProblemsTest.problem(send(OLGA, HttpMethod.POST, "/api/issues/ISS-999/comments", "{\"text\":\"Есть кто?\"}"), 404, "urn:tracker:not-found", "Заявка не найдена.");
    }

    @Test
    @DisplayName("Пустой и слишком длинный текст: 400 и поле text")
    void invalid() {
        for (String body : List.of("{}", "{\"text\":\"\"}", "{\"text\":\" \\n \"}", "{\"text\":\"" + "я".repeat(1001) + "\"}")) {
            MvcTestResult answer = send(OLGA, HttpMethod.POST, COMMENTS, body);
            ProblemsTest.problem(answer, 400, "urn:tracker:invalid", "Проверьте поля.");
            assertThat(this.<List<String>>read(answer, "$.errors[*].field")).as("поля в errors").containsExactly("text");
        }
        assertThat(add(OLGA, "  " + "я".repeat(1000) + "  ").getResponse().getStatus()).as("ровно 1000 символов без пробелов по краям").isEqualTo(201);
        assertThat(this.<List<String>>read(get(COMMENTS), "$.items[*].text")).as("записан только верный").hasSize(1);
    }

    @Test
    @DisplayName("Удаляет автор или администратор, остальным 403")
    void rights() {
        String olgas = path(add(OLGA, "Моё")), ivans = path(add(IVAN, "Моё тоже")), third = path(add(IVAN, "И это"));
        ProblemsTest.problem(send(IVAN, HttpMethod.DELETE, olgas, null), 403, "urn:tracker:forbidden", "Недостаточно прав.");
        assertThat(this.<List<String>>read(get(COMMENTS), "$.items[*].text")).as("после отказа всё на месте").hasSize(3);
        assertThat(send(IVAN, HttpMethod.DELETE, ivans, null).getResponse().getStatus()).as("Иван удаляет своё").isEqualTo(204);
        assertThat(send(OLGA, HttpMethod.DELETE, third, null).getResponse().getStatus()).as("администратор удаляет чужое").isEqualTo(204);
        assertThat(this.<List<String>>read(get(COMMENTS), "$.items[*].text")).as("что осталось").containsExactly("Моё");
    }

    @Test
    @DisplayName("Комментария уже нет или он от другой заявки: 404")
    void gone() {
        String mine = path(add(OLGA, "Недолго"));
        ProblemsTest.problem(send(OLGA, HttpMethod.DELETE, mine.replace("ISS-032", "ISS-001"), null), 404, "urn:tracker:not-found", "Комментарий уже удалён.");
        send(OLGA, HttpMethod.DELETE, mine, null);
        ProblemsTest.problem(send(OLGA, HttpMethod.DELETE, mine, null), 404, "urn:tracker:not-found", "Комментарий уже удалён.");
    }

    @Test
    @DisplayName("Повтор с тем же ключом: тот же комментарий. Новый ключ: новый, даже если текст прежний")
    void key() {
        String key = UUID.randomUUID().toString();
        MvcTestResult first = add(IVAN, "Перезапустил", key), again = add(IVAN, "Перезапустил", key);
        assertThat(again.getResponse().getStatus()).as("повтор: %s", text(again)).isEqualTo(201);
        assertThat(this.<Integer>read(again, "$.id")).as("номер в ответе на повтор").isNotNull().isEqualTo(read(first, "$.id"));
        add(IVAN, "Перезапустил", UUID.randomUUID().toString());
        assertThat(this.<List<String>>read(get(COMMENTS), "$.items[*].text")).as("всего комментариев").hasSize(2);
    }

    @Test
    @DisplayName("Восемь одинаковых запросов в один миг: комментарий один, 500 нет")
    void together() {
        for (int round = 0; round < 5; round++) {
            String key = UUID.randomUUID().toString();
            List<MvcTestResult> answers = atOnce(() -> add(IVAN, "Нажал восемь раз", key));
            assertThat(answers).as("статусы").extracting(answer -> answer.getResponse().getStatus()).containsOnly(201);
            assertThat(answers.stream().map(answer -> this.<Integer>read(answer, "$.id")).distinct()).as("номера в ответах").hasSize(1);
        }
        assertThat(this.<List<String>>read(get(COMMENTS), "$.items[*].text")).as("по одному на ключ").hasSize(5);
    }

    @Test
    @DisplayName("Восемь удалений в один миг: одному 204, остальным 404, 500 нет")
    void goneTogether() {
        for (int round = 0; round < 5; round++) {
            String path = path(add(OLGA, "Спорный"));
            assertThat(atOnce(() -> send(OLGA, HttpMethod.DELETE, path, null))).as("статусы").extracting(answer -> answer.getResponse().getStatus()).containsOnlyOnce(204).containsOnly(204, 404);
        }
    }

    @Test
    @DisplayName("Добавили или удалили: остальные узнают из события. Отказ никого не беспокоит")
    void events() {
        heard.events.clear();
        String path = path(add(OLGA, "Слышно?"));
        assertThat(heard.events).as("после POST").containsExactly(new IssueEvent("changed", "ISS-032"));
        send(IVAN, HttpMethod.DELETE, path, null);
        assertThat(heard.events).as("после отказа в удалении").hasSize(1);
        send(OLGA, HttpMethod.DELETE, path, null);
        assertThat(heard.events).as("после удаления").hasSize(2).containsOnly(new IssueEvent("changed", "ISS-032"));
    }

    @Test
    @DisplayName("Версия заявки от комментариев не растёт: иначе они мешали бы тому, кто правит саму заявку")
    void version() {
        Integer before = read(get("/api/issues/ISS-032"), "$.version");
        path(add(OLGA, "Просто слова"));
        assertThat(this.<Integer>read(get("/api/issues/ISS-032"), "$.version")).as("version заявки").isEqualTo(before);
    }

    @Test
    @DisplayName("Заявку удалили: комментарии не достаются следующей с тем же номером")
    void orphans() {
        String issue = newIssue("Заведена по ошибке");
        assertThat(send(IVAN, HttpMethod.POST, "/api/issues/" + issue + "/comments", "{\"text\":\"Это дубль\"}").getResponse().getStatus()).as("комментарий").isEqualTo(201);
        assertThat(send(HttpMethod.DELETE, "/api/issues/" + issue, null).getResponse().getStatus()).as("удаление заявки, у которой есть комментарии").isEqualTo(204);
        assertThat(newIssue("Совсем другая")).as("номер следующей заявки").isEqualTo(issue);
        assertThat(text(get("/api/issues/" + issue + "/comments"))).as("комментарии новой заявки").isEqualTo("{\"items\":[]}");
    }

    @Test
    @DisplayName("Пульт вернул начальные данные: комментариев снова нет")
    void reset() {
        path(add(OLGA, "До сброса"));
        data.reset();
        assertThat(text(get(COMMENTS))).as("после сброса").isEqualTo("{\"items\":[]}");
    }

    private MvcTestResult add(Account who, String text) { return add(who, text, UUID.randomUUID().toString()); }

    private MvcTestResult add(Account who, String text, String key) {
        return as(who).method(HttpMethod.POST).uri(COMMENTS).header("Idempotency-Key", key).contentType(MediaType.APPLICATION_JSON).content(("{\"text\":\"" + text + "\"}").getBytes(StandardCharsets.UTF_8)).exchange();
    }

    /** Адрес комментария из ответа на POST. */
    private String path(MvcTestResult added) {
        Integer id = read(added, "$.id");
        assertThat(id).as("id в ответе на POST: %s", text(added)).isNotNull();
        return COMMENTS + "/" + id;
    }

    private String newIssue(String title) { return read(send(HttpMethod.POST, "/api/issues", "{\"title\":\"" + title + "\",\"priority\":\"LOW\"}"), "$.id"); }

    private static List<MvcTestResult> atOnce(Supplier<MvcTestResult> request) {
        try (ExecutorService threads = Executors.newFixedThreadPool(8)) {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<MvcTestResult>> answers = IntStream.range(0, 8).mapToObj(each -> threads.submit(() -> {
                start.await();
                return request.get();
            })).toList();
            start.countDown();
            return answers.stream().map(CommentsTest::wait).toList();
        }
    }

    private static MvcTestResult wait(Future<MvcTestResult> answer) {
        try {
            return answer.get();
        } catch (Exception error) {
            throw new IllegalStateException(error);
        }
    }
}
