package tracker.issues;

import java.time.Instant;

/** Заявка такой, какой её видит браузер. */
public record IssueView(String id, String title, String description, Status status, Priority priority, Instant createdAt, long version) {
    public static IssueView of(Issue issue) {
        return new IssueView(issue.getId(), issue.getTitle(), issue.getDescription(), issue.getStatus(), issue.getPriority(), issue.getCreatedAt(), issue.getVersion());
    }
}
