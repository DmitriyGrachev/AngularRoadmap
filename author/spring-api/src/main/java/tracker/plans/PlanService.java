package tracker.plans;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tracker.events.IssueEvent;
import tracker.issues.IssueRepository;
import tracker.problems.Conflict;
import tracker.problems.InvalidFields;
import tracker.problems.NotFound;

@Service
@Transactional
public class PlanService {
    private final PlanRepository plans;
    private final IssueRepository issues;
    private final ApplicationEventPublisher events;
    /** Номер удалённого шага никому не достаётся: иначе опоздавшая правка попала бы в чужую строку. */
    private final AtomicLong lastStep = new AtomicLong();

    PlanService(PlanRepository plans, IssueRepository issues, ApplicationEventPublisher events) {
        this.plans = plans;
        this.issues = issues;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public PlanView one(String issue) {
        return PlanView.of(find(issue));
    }

    public PlanView replace(String issue, PlanChange given) {
        Plan plan = find(issue);
        if (!Objects.equals(plan.getVersion(), given.version())) throw new Conflict(PlanView.of(plan));
        plan.replace(numbered(given.items(), plan.getSteps()));
        plans.saveAndFlush(plan);
        events.publishEvent(new IssueEvent("changed", issue));
        return PlanView.of(plan);
    }

    private List<Step> numbered(List<PlanChange.Row> rows, List<Step> old) {
        Set<String> known = old.stream().map(Step::id).collect(Collectors.toCollection(HashSet::new));
        Map<String, String> wrong = new LinkedHashMap<>();
        List<Step> next = new ArrayList<>();
        for (PlanChange.Row row : rows) {
            if (row.id() != null && !known.remove(row.id())) wrong.put("items[" + next.size() + "].id", "Шаг «" + row.title() + "» уже удалил кто-то другой.");
            next.add(new Step(row.id() != null ? row.id() : "s-" + nextNumber(), row.title(), row.minutes(), row.done()));
        }
        if (!wrong.isEmpty()) throw new InvalidFields(wrong);
        return next;
    }

    private long nextNumber() {
        return lastStep.updateAndGet(last -> Math.max(last, plans.lastStep()) + 1);
    }

    private Plan find(String issue) {
        if (!issues.existsById(issue)) throw new NotFound("Заявка не найдена.");
        return plans.findById(issue).orElseGet(() -> new Plan(issue));
    }
}
