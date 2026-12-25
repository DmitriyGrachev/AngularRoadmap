package tracker.issues;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Тело PATCH. Поля, которого нет в запросе, не меняем. version — та, что человек видел, когда правил. */
public record IssueChange(
    @Size(min = 3, max = 120, message = NewIssue.TITLE) String title,
    @Size(max = 2000, message = NewIssue.DESCRIPTION) String description,
    Status status,
    Priority priority,
    @NotNull(message = "Пришлите версию, которую меняете.") Long version
) {
    public IssueChange {
        title = title == null ? null : title.strip();
    }
}
