package tracker.issues;

import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tracker.problems.Conflict;

@RestController
@RequestMapping("/api")
class IssueController {
    record IssuePage(List<IssueView> items, long total, int page, int size) {}
    record TitleCheck(boolean taken) {}

    private final IssueService issues;

    IssueController(IssueService issues) {
        this.issues = issues;
    }

    @GetMapping("/issues")
    IssuePage list(@Valid IssueQuery query) {
        Page<IssueView> found = issues.search(query);
        return new IssuePage(found.getContent(), found.getTotalElements(), query.page(), query.size());
    }

    @GetMapping("/issues/{id}")
    IssueView one(@PathVariable String id) {
        return issues.one(id);
    }

    @PostMapping("/issues")
    @ResponseStatus(HttpStatus.CREATED)
    IssueView create(@Valid @RequestBody NewIssue given, @RequestHeader(name = "Idempotency-Key", required = false) String key) {
        try {
            return issues.create(given, key);
        } catch (DataIntegrityViolationException twin) {
            // Два одинаковых запроса пришли одновременно: второй увидит то, что создал первый.
            return issues.create(given, key);
        }
    }

    @PatchMapping("/issues/{id}")
    IssueView change(@PathVariable String id, @Valid @RequestBody IssueChange given) {
        try {
            return issues.change(id, given);
        } catch (ObjectOptimisticLockingFailureException late) {
            // Кто-то записал между нашим SELECT и UPDATE. Для человека это тот же конфликт.
            throw new Conflict(issues.one(id));
        }
    }

    @DeleteMapping("/issues/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@PathVariable String id) {
        issues.remove(id);
    }

    @GetMapping("/titles")
    TitleCheck title(@RequestParam String title, @RequestParam(required = false) String except) {
        return new TitleCheck(issues.taken(title, except));
    }

    @GetMapping("/summary")
    Map<Status, Long> summary() {
        return issues.summary();
    }
}
