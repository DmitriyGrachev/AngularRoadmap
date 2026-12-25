package tracker.events;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** Рассылает события всем открытым страницам. */
@RestController
public class Events {
    private record Sent(long id, IssueEvent event) {}

    private final Set<SseEmitter> listeners = new LinkedHashSet<>();
    private final Deque<Sent> recent = new ArrayDeque<>();
    private long last;

    @GetMapping(path = "/api/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    synchronized SseEmitter open(@RequestHeader(name = "Last-Event-ID", required = false) Long seen) {
        SseEmitter listener = new SseEmitter(0L);
        listener.onCompletion(() -> forget(listener));
        listener.onError(error -> forget(listener));
        listeners.add(listener);
        send(listener, SseEmitter.event().reconnectTime(1000).comment("слушаем"));
        if (seen != null) recent.stream().filter(sent -> sent.id() > seen).forEach(sent -> send(listener, message(sent)));
        return listener;
    }

    /** Только после COMMIT: иначе страница перечитает заявку раньше, чем изменение станет видно. */
    @TransactionalEventListener(fallbackExecution = true)
    synchronized void publish(IssueEvent event) {
        Sent sent = new Sent(++last, event);
        recent.addLast(sent);
        if (recent.size() > 100) recent.removeFirst();
        List.copyOf(listeners).forEach(listener -> send(listener, message(sent)));
    }

    /** По ping страница отличает тишину от обрыва, а сервер узнаёт, что клиент ушёл. */
    @Scheduled(fixedRate = 5000)
    synchronized void ping() {
        List.copyOf(listeners).forEach(listener -> send(listener, SseEmitter.event().name("ping").data("ok")));
    }

    /** Сервер при остановке ждёт, пока закончатся все запросы, а эти сами не кончаются никогда. */
    @EventListener(ContextClosedEvent.class)
    synchronized void close() {
        List.copyOf(listeners).forEach(SseEmitter::complete);
    }

    public synchronized int listening() { return listeners.size(); }

    private synchronized void forget(SseEmitter listener) { listeners.remove(listener); }

    private static SseEmitter.SseEventBuilder message(Sent sent) {
        return SseEmitter.event().id(String.valueOf(sent.id())).name("issue").data(sent.event(), MediaType.APPLICATION_JSON);
    }

    private void send(SseEmitter listener, SseEmitter.SseEventBuilder message) {
        try {
            listener.send(message);
        } catch (IOException | IllegalStateException gone) {
            listeners.remove(listener);
        }
    }
}
