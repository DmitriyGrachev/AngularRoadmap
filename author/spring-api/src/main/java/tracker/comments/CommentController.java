package tracker.comments;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tracker.session.Account;

@RestController
@RequestMapping("/api/issues/{issue}/comments")
class CommentController {
    /** Список внутри объекта: понадобятся страницы — рядом появится total, и прежние читатели не сломаются. */
    record Comments(List<CommentView> items) {}

    private final CommentService comments;

    CommentController(CommentService comments) {
        this.comments = comments;
    }

    @GetMapping
    Comments all(@PathVariable String issue) {
        return new Comments(comments.all(issue));
    }

    /** Кто пишет, знает сессия. Имени из тела запроса верить нельзя. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    CommentView add(@PathVariable String issue, @Valid @RequestBody NewComment given, @RequestHeader(name = "Idempotency-Key", required = false) String key, @AuthenticationPrincipal Account who) {
        try {
            return comments.add(issue, given, key, who);
        } catch (DataIntegrityViolationException late) {
            // В тот же миг пришёл такой же запрос или заявку удалили. Вторая попытка увидит, что именно.
            return comments.add(issue, given, key, who);
        }
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@PathVariable String issue, @PathVariable long id, @AuthenticationPrincipal Account who) {
        comments.remove(issue, id, who);
    }
}
