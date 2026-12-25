package tracker.panel;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingResponseWrapper;

/** Режимы пульта. Стоит раньше всех фильтров, как прокси перед приложением. */
@Component
@Profile("dev")
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
class Obstacles extends OncePerRequestFilter {
    enum Mode {
        NORMAL("Обычный режим"),
        SLOW("Медленно: каждый ответ через 1,5 секунды"),
        ERROR("Каждый запрос получает 500 без тела"),
        LOST("Ответ на запись теряется: сервер всё сделал, а прокси не дождался и вернул 504");

        final String title;
        Mode(String title) { this.title = title; }
    }

    private static final Logger LOG = LoggerFactory.getLogger("tracker");
    volatile Mode mode = Mode.NORMAL;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/") || request.getRequestURI().equals("/api/events");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        long started = System.nanoTime();
        int status = pass(request, response, chain);
        String id = request.getHeader("X-Request-Id");
        LOG.info("{} {}{} → {}, {} мс{}", request.getMethod(), request.getRequestURI(), request.getQueryString() == null ? "" : "?" + request.getQueryString(), status, (System.nanoTime() - started) / 1_000_000, id == null ? "" : ", номер " + id);
    }

    private int pass(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        try {
            if (mode == Mode.SLOW) Thread.sleep(1500);
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
        }
        if (mode == Mode.ERROR) {
            response.setStatus(500);
        } else if (mode == Mode.LOST && !request.getMethod().equals("GET")) {
            ContentCachingResponseWrapper answer = new ContentCachingResponseWrapper(response);
            chain.doFilter(request, answer);
            if (answer.getStatus() >= 300) answer.copyBodyToResponse();
            else html(response, 504, "<html><body><h1>504 Gateway Timeout</h1></body></html>");
        } else {
            chain.doFilter(request, response);
        }
        return response.getStatus();
    }

    private static void html(HttpServletResponse response, int status, String page) throws IOException {
        response.reset();
        response.setStatus(status);
        response.setContentType("text/html; charset=utf-8");
        response.getOutputStream().write(page.getBytes(StandardCharsets.UTF_8));
    }
}
