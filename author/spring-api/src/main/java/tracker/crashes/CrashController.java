package tracker.crashes;

import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Сбои страниц попадают в тот же журнал, что и сбои сервера. */
@RestController
class CrashController {
    private static final Logger log = LoggerFactory.getLogger(CrashController.class);

    @PostMapping("/api/crashes")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void report(@Valid @RequestBody Crash crash) {
        log.warn("Сбой страницы {}, версия {}: {}{}", line(crash.where()), line(crash.release()), line(crash.message()), stack(crash.stack()));
    }

    /** Перевод строки в чужом тексте — это способ дописать в журнал чужую строку. */
    private static String line(String text) { return text == null ? "?" : text.replaceAll("\\p{Cntrl}+", " ").strip(); }

    /** Стеку переводы строк нужны, зато отступ показывает, что это продолжение. */
    private static String stack(String text) { return text == null || text.isBlank() ? "" : text.lines().map(line -> "\n    | " + line(line)).reduce("", String::concat); }
}
