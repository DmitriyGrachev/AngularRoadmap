package tracker.comments;

import java.time.Instant;

/** Комментарий такой, каким его видит браузер. */
public record CommentView(long id, Author author, String text, Instant createdAt) {
    static CommentView of(Comment comment) {
        return new CommentView(comment.getId(), comment.getAuthor(), comment.getText(), comment.getCreatedAt());
    }
}
