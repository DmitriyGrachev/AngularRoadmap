package tracker.comments;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tracker.events.IssueEvent;
import tracker.issues.Issue;
import tracker.issues.IssueRepository;
import tracker.problems.NotFound;
import tracker.session.Account;

@Service
@Transactional
public class CommentService {
    private final CommentRepository comments;
    private final IssueRepository issues;
    private final ApplicationEventPublisher events;

    CommentService(CommentRepository comments, IssueRepository issues, ApplicationEventPublisher events) {
        this.comments = comments;
        this.issues = issues;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public List<CommentView> all(String issue) {
        return comments.findByIssueIdOrderById(find(issue).getId()).stream().map(CommentView::of).toList();
    }

    /** Повтор с тем же ключом ничего не добавляет: в ответе комментарий, который появился в первый раз. */
    public CommentView add(String issue, NewComment given, String key, Account who) {
        Comment earlier = key == null ? null : comments.findByCreationKey(key).orElse(null);
        if (earlier != null) return CommentView.of(earlier);
        Comment comment = comments.save(new Comment(find(issue), Author.of(who), given.text(), Instant.now().truncatedTo(ChronoUnit.MILLIS), key));
        events.publishEvent(new IssueEvent("changed", issue));
        return CommentView.of(comment);
    }

    public void remove(String issue, long id, Account who) {
        Comment comment = comments.findByIdAndIssueId(id, issue).orElseThrow(CommentService::gone);
        if (!comment.getAuthor().login().equals(who.login()) && !who.role().equals("ADMIN")) throw new AccessDeniedException("Комментарий написал не " + who.login());
        // Тот же комментарий могли удалить между чтением и этой строкой.
        if (comments.erase(id) == 0) throw gone();
        events.publishEvent(new IssueEvent("changed", issue));
    }

    private Issue find(String id) {
        return issues.findById(id).orElseThrow(() -> new NotFound("Заявка не найдена."));
    }

    private static NotFound gone() {
        return new NotFound("Комментарий уже удалён.");
    }
}
