package tracker.panel;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tracker.events.IssueEvent;
import tracker.issues.Issue;
import tracker.issues.IssueRepository;
import tracker.issues.Priority;
import tracker.issues.Status;
import tracker.plans.Plan;
import tracker.plans.PlanRepository;
import tracker.plans.Step;

/** Кнопки «Коллега…»: заявку ISS-032 меняет кто-то другой. */
@Component
@Profile("dev")
@Transactional
class Colleague {
    private static final String ISSUE = "ISS-032";

    private final IssueRepository issues;
    private final PlanRepository plans;
    private final ApplicationEventPublisher events;
    private int turn;

    Colleague(IssueRepository issues, PlanRepository plans, ApplicationEventPublisher events) {
        this.issues = issues;
        this.plans = plans;
        this.events = events;
    }

    void act(String action) {
        turn++;
        switch (action) {
            case "create" -> {
                Issue created = issues.save(new Issue("ISS-%03d".formatted(issues.lastNumber() + 1), "Заявка от коллеги " + turn, "", Status.OPEN, Priority.MEDIUM, Instant.now().truncatedTo(ChronoUnit.MILLIS)));
                events.publishEvent(new IssueEvent("created", created.getId()));
            }
            case "priority" -> issues.findById(ISSUE).ifPresent(issue -> {
                issue.change(null, null, null, Priority.values()[(issue.getPriority().ordinal() + 1) % 3]);
                events.publishEvent(new IssueEvent("changed", ISSUE));
            });
            case "title" -> issues.findById(ISSUE).ifPresent(issue -> {
                issue.change("Список тормозит, правка коллеги " + turn, null, null, null);
                events.publishEvent(new IssueEvent("changed", ISSUE));
            });
            case "step" -> plans.findById(ISSUE).ifPresent(this::markStep);
            default -> { }
        }
    }

    /** Отмечает следующий шаг. Все сделаны — добавляет ещё один. */
    private void markStep(Plan plan) {
        List<Step> steps = new ArrayList<>(plan.getSteps());
        Step next = steps.stream().filter(step -> !step.done()).findFirst().orElse(null);
        if (next == null) steps.add(new Step("s-" + (1000 + turn), "Шаг от коллеги", 30, false));
        else steps.set(steps.indexOf(next), new Step(next.id(), next.title(), next.minutes(), true));
        plan.replace(steps);
        events.publishEvent(new IssueEvent("changed", ISSUE));
    }
}
