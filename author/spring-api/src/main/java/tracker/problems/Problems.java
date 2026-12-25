package tracker.problems;

import java.net.URI;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Единственное место, где исключения превращаются в ответы. Договор — в README.md, «Отказы». */
@RestControllerAdvice
public class Problems extends ResponseEntityExceptionHandler {
    private static final Logger LOG = LoggerFactory.getLogger(Problems.class);

    record FieldError(String field, String message) {}

    /** Правила из аннотаций. Путь вложенной строки Spring собирает сам: items[1].minutes. */
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException error, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        // Не удалось превратить строку в число или enum — тогда в сообщении имена наших классов.
        List<FieldError> errors = error.getFieldErrors().stream().map(field -> new FieldError(field.getField(), field.isBindingFailure() ? "Непонятное значение." : field.getDefaultMessage())).toList();
        return handleExceptionInternal(error, invalid(errors), headers, status, request);
    }

    @ExceptionHandler
    ProblemDetail handle(InvalidFields error) {
        return invalid(error.fields().entrySet().stream().map(field -> new FieldError(field.getKey(), field.getValue())).toList());
    }

    @ExceptionHandler
    ProblemDetail handle(NotFound error) {
        return problem(HttpStatus.NOT_FOUND, "not-found", error.getMessage());
    }

    @ExceptionHandler
    ProblemDetail handle(Conflict error) {
        ProblemDetail problem = problem(HttpStatus.CONFLICT, "conflict", error.getMessage());
        problem.setProperty("current", error.current());
        return problem;
    }

    @ExceptionHandler
    ProblemDetail handle(AuthenticationException error) {
        return problem(HttpStatus.UNAUTHORIZED, "unauthorized", error instanceof BadCredentialsException ? "Неверный логин или пароль." : "Войдите, чтобы продолжить.");
    }

    @ExceptionHandler
    ProblemDetail handle(AccessDeniedException error) {
        return error instanceof CsrfException ? problem(HttpStatus.FORBIDDEN, "csrf", "Страница устарела. Обновите её.") : problem(HttpStatus.FORBIDDEN, "forbidden", "Недостаточно прав.");
    }

    /** Всё, чего не ждали. Подробности — в журнал: в тексте исключения бывают запросы, адреса и имена. */
    @ExceptionHandler
    ProblemDetail handle(Exception error) {
        LOG.error("Непредвиденная ошибка", error);
        return ProblemDetail.forStatus(HttpStatus.INTERNAL_SERVER_ERROR);
    }

    private static ProblemDetail invalid(List<FieldError> errors) {
        ProblemDetail problem = problem(HttpStatus.BAD_REQUEST, "invalid", "Проверьте поля.");
        problem.setProperty("errors", errors);
        return problem;
    }

    private static ProblemDetail problem(HttpStatus status, String type, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create("urn:tracker:" + type));
        return problem;
    }
}
