package tracker.issues;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record NewIssue(
    @NotNull(message = NewIssue.TITLE) @Size(min = 3, max = 120, message = NewIssue.TITLE) String title,
    @Size(max = 2000, message = NewIssue.DESCRIPTION) String description,
    @NotNull(message = "Выберите LOW, MEDIUM или HIGH.") Priority priority
) {
    static final String TITLE = "От 3 до 120 символов без пробелов по краям.", DESCRIPTION = "Не более 2000 символов.";

    public NewIssue {
        title = title == null ? null : title.strip();
        description = description == null ? "" : description;
    }
}
