package tracker.panel;

import java.util.Arrays;
import java.util.stream.Collectors;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tracker.events.Events;

/** Пульт для уроков: http://127.0.0.1:8080/panel. Есть только в профиле dev. */
@RestController
@RequestMapping("/panel")
@Profile("dev")
class Panel {
    private final Obstacles obstacles;
    private final OpenSessions sessions;
    private final StartingData data;
    private final Colleague colleague;
    private final Events events;

    Panel(Obstacles obstacles, OpenSessions sessions, StartingData data, Colleague colleague, Events events) {
        this.obstacles = obstacles;
        this.sessions = sessions;
        this.data = data;
        this.colleague = colleague;
        this.events = events;
    }

    /** Своя цепочка фильтров: правила приложения пульта не касаются. */
    @Bean
    @Order(1)
    static SecurityFilterChain panelChain(HttpSecurity http) throws Exception {
        return http.securityMatcher("/panel/**").authorizeHttpRequests(rules -> rules.anyRequest().permitAll()).csrf(csrf -> csrf.disable()).build();
    }

    @PostMapping("/mode")
    ResponseEntity<Void> mode(@RequestParam Obstacles.Mode mode) {
        obstacles.mode = mode;
        return back();
    }

    @PostMapping("/reset")
    ResponseEntity<Void> reset() {
        obstacles.mode = Obstacles.Mode.NORMAL;
        data.reset();
        return back();
    }

    @PostMapping("/expire")
    ResponseEntity<Void> expire() {
        sessions.expire();
        return back();
    }

    @PostMapping("/colleague")
    ResponseEntity<Void> colleague(@RequestParam("do") String action) {
        colleague.act(action);
        return back();
    }

    private static ResponseEntity<Void> back() { return ResponseEntity.status(HttpStatus.SEE_OTHER).header("Location", "/panel").build(); }

    @GetMapping(produces = MediaType.TEXT_HTML_VALUE + ";charset=utf-8")
    String page() {
        String modes = Arrays.stream(Obstacles.Mode.values()).map(mode -> "<button name=\"mode\" value=\"%s\"%s>%s</button>".formatted(mode, mode == obstacles.mode ? " aria-current=\"true\"" : "", mode.title)).collect(Collectors.joining());
        return """
            <!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Пульт Spring-сервера</title>
            <style>body{font:17px/1.5 system-ui;max-width:620px;margin:40px auto;padding:0 16px;color:#1f3029}button{display:block;width:100%%;margin:8px 0;padding:11px 14px;font:inherit;text-align:left;border:1px solid #b9cabf;border-radius:8px;background:#fff;cursor:pointer}button[aria-current]{background:#dff0e4;border-color:#2c7a4b;font-weight:600}</style>
            <h1>Пульт Spring-сервера</h1><p>Режим действует на все запросы к API, код менять не нужно.</p>
            <form method="post" action="/panel/mode">%s</form>
            <h2>Коллега</h2><p>События слушают: %d.</p>
            <form method="post" action="/panel/colleague"><button name="do" value="priority">Коллега сменил срочность ISS-032</button><button name="do" value="title">Коллега переименовал ISS-032</button><button name="do" value="step">Коллега отметил шаг в заявке ISS-032</button><button name="do" value="create">Коллега создал заявку</button></form>
            <h2>Действия</h2><form method="post" action="/panel/expire"><button>Завершить все сессии: следующий запрос получит 401</button></form><form method="post" action="/panel/reset"><button>Вернуть начальные данные</button></form></html>""".formatted(modes, events.listening());
    }
}
