package tracker.issues;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.EnumMap;
import java.util.Map;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tracker.events.IssueEvent;
import tracker.plans.PlanRepository;
import tracker.problems.Conflict;
import tracker.problems.InvalidFields;
import tracker.problems.NotFound;

@Service
@Transactional
public class IssueService {
    private final IssueRepository issues;
    private final PlanRepository plans;
    private final CreationKeys keys;
    private final ApplicationEventPublisher events;

    IssueService(IssueRepository issues, PlanRepository plans, CreationKeys keys, ApplicationEventPublisher events) {
        this.issues = issues;
        this.plans = plans;
        this.keys = keys;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public Page<IssueView> search(IssueQuery query) {
        return issues.findAll(query.filter(), query.pageable()).map(IssueView::of);
    }

    @Transactional(readOnly = true)
    public IssueView one(String id) {
        return IssueView.of(find(id));
    }

    /** Повтор с тем же ключом ничего не создаёт: в ответе заявка, созданная в первый раз. */
    public IssueView create(NewIssue given, String key) {
        CreationKey earlier = key == null ? null : keys.findById(key).orElse(null);
        if (earlier != null) return one(earlier.getIssue());
        refuseTaken(given.title(), null);
        Issue issue = issues.save(new Issue("ISS-%03d".formatted(issues.lastNumber() + 1), given.title(), given.description(), Status.OPEN, given.priority(), Instant.now().truncatedTo(ChronoUnit.MILLIS)));
        if (key != null) keys.save(new CreationKey(key, issue.getId()));
        events.publishEvent(new IssueEvent("created", issue.getId()));
        return IssueView.of(issue);
    }

    public IssueView change(String id, IssueChange given) {
        Issue issue = find(id);
        // Записать версию в сущность мало: Hibernate сверяет с той, которую прочитал сам, секунду назад.
        if (issue.getVersion() != given.version()) throw new Conflict(IssueView.of(issue));
        if (given.title() != null) refuseTaken(given.title(), id);
        issue.change(given.title(), given.description(), given.status(), given.priority());
        issues.flush();
        events.publishEvent(new IssueEvent("changed", id));
        return IssueView.of(issue);
    }

    public void remove(String id) {
        issues.delete(find(id));
        plans.deleteById(id);
        events.publishEvent(new IssueEvent("removed", id));
    }

    @Transactional(readOnly = true)
    public boolean taken(String title, String except) {
        return issues.taken(title.strip(), except);
    }

    @Transactional(readOnly = true)
    public Map<Status, Long> summary() {
        Map<Status, Long> counts = new EnumMap<>(Status.class);
        for (Status status : Status.values()) counts.put(status, 0L);
        issues.totals().forEach(total -> counts.put(total.status(), total.count()));
        return counts;
    }

    private Issue find(String id) {
        return issues.findById(id).orElseThrow(() -> new NotFound("Заявка не найдена."));
    }

    private void refuseTaken(String title, String except) {
        if (issues.taken(title, except)) throw new InvalidFields("title", "Заявка с таким названием уже есть.");
    }
}
