package tracker.issues;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import java.util.Locale;
import java.util.Objects;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;

/** Параметры списка из адреса. Все необязательные. */
public record IssueQuery(
    String q, Status status, Priority priority,
    @Pattern(regexp = "new|created|title|priority", message = IssueQuery.ODD) String sort,
    @Pattern(regexp = "asc|desc", message = IssueQuery.ODD) String dir,
    @Min(value = 0, message = IssueQuery.ODD) Integer page,
    @Min(value = 1, message = IssueQuery.ODD) @Max(value = 100, message = IssueQuery.ODD) Integer size
) {
    static final String ODD = "Непонятное значение.";

    public IssueQuery {
        q = Objects.requireNonNullElse(q, "").strip().toLowerCase(Locale.ROOT);
        sort = Objects.requireNonNullElse(sort, "new");
        dir = Objects.requireNonNullElse(dir, sort.equals("title") ? "asc" : "desc");
        page = Objects.requireNonNullElse(page, 0);
        size = Objects.requireNonNullElse(size, 10);
    }

    Specification<Issue> filter() {
        return (issue, query, build) -> build.and(
            status == null ? build.conjunction() : build.equal(issue.get("status"), status),
            priority == null ? build.conjunction() : build.equal(issue.get("priority"), priority),
            // Ищем и в номере, и в названии. В LIKE знаки % и _ особенные, поэтому экранируем их.
            build.like(build.lower(build.concat(build.concat(issue.get("id"), " "), issue.get("title"))), "%" + q.replaceAll("([%_\\\\])", "\\\\$1") + "%", '\\'));
    }

    Pageable pageable() {
        String field = sort.equals("new") || sort.equals("created") ? "createdAt" : sort;
        // Равные всегда идут от новых к старым, иначе одна заявка могла бы попасть на две страницы.
        return PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(dir), field).and(Sort.by(Sort.Direction.DESC, "createdAt")));
    }
}
