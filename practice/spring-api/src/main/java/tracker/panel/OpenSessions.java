package tracker.panel;

import jakarta.servlet.http.HttpSession;
import jakarta.servlet.http.HttpSessionEvent;
import jakarta.servlet.http.HttpSessionListener;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** Помнит открытые сессии, чтобы пульт мог завершить их все. */
@Component
@Profile("dev")
class OpenSessions implements HttpSessionListener {
    private final Set<HttpSession> open = ConcurrentHashMap.newKeySet();

    @Override public void sessionCreated(HttpSessionEvent event) { open.add(event.getSession()); }
    @Override public void sessionDestroyed(HttpSessionEvent event) { open.remove(event.getSession()); }

    void expire() { List.copyOf(open).forEach(HttpSession::invalidate); }
}
