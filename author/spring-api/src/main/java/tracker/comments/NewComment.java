package tracker.comments;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record NewComment(@NotNull(message = NewComment.TEXT) @Size(min = 1, max = NewComment.LONGEST, message = NewComment.TEXT) String text) {
    static final int LONGEST = 1000;
    static final String TEXT = "От 1 до 1000 символов.";

    public NewComment {
        text = text == null ? null : text.strip();
    }
}
