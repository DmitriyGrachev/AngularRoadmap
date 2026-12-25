package tracker.problems;

import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Единственное место, где исключения превращаются в ответы. Договор — в README.md, «Отказы». */
@RestControllerAdvice
public class Problems extends ResponseEntityExceptionHandler {
    // TODO w18-01
}
