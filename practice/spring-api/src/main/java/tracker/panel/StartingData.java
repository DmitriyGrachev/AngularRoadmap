package tracker.panel;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;
import tracker.events.IssueEvent;
import tracker.issues.CreationKeys;
import tracker.issues.Issue;
import tracker.issues.IssueRepository;
import tracker.issues.Priority;
import tracker.issues.Status;
import tracker.plans.Plan;
import tracker.plans.PlanRepository;
import tracker.plans.Step;

/** База живёт в памяти, поэтому каждый запуск начинается с одних и тех же заявок. */
@Component
public class StartingData implements SmartInitializingSingleton {
    private record Row(String id, String title, String description, Status status, Priority priority, Instant createdAt) {}
    private record Lists(Map<String, List<Step>> steps) {}

    private final IssueRepository issues;
    private final PlanRepository plans;
    private final CreationKeys keys;
    private final ApplicationEventPublisher events;
    private final JsonMapper json;

    StartingData(IssueRepository issues, PlanRepository plans, CreationKeys keys, ApplicationEventPublisher events, JsonMapper json) {
        this.issues = issues;
        this.plans = plans;
        this.keys = keys;
        this.events = events;
        this.json = json;
    }

    /** Раньше, чем сервер откроет порт: первый же запрос увидит заявки. */
    @Override
    @Transactional
    public void afterSingletonsInstantiated() { reset(); }

    @Transactional
    public void reset() {
        keys.deleteAllInBatch();
        plans.deleteAll();
        issues.deleteAllInBatch();
        for (Row row : read("starting/issues.json", Row[].class)) issues.save(new Issue(row.id(), row.title(), row.description(), row.status(), row.priority(), row.createdAt()));
        read("starting/lists.json", Lists.class).steps().forEach((id, steps) -> {
            Plan plan = new Plan(id);
            plan.replace(steps);
            plans.save(plan);
        });
        events.publishEvent(new IssueEvent("reset", null));
    }

    private <T> T read(String path, Class<T> type) {
        try (InputStream input = new ClassPathResource(path).getInputStream()) {
            return json.readValue(input, type);
        } catch (IOException error) {
            throw new UncheckedIOException(error);
        }
    }
}
