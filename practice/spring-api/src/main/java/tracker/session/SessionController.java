package tracker.session;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.InsufficientAuthenticationException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.CookieClearingLogoutHandler;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Вход JSON-запросом вместо страницы, которую рисует сервер. */
@RestController
@RequestMapping("/api/session")
class SessionController {
    record User(String login, String name, String role) {
        static User of(Account account) { return new User(account.login(), account.name(), account.role()); }
    }
    record Credentials(@NotBlank(message = "Введите логин.") String login, @NotBlank(message = "Введите пароль.") String password) {}

    private final AuthenticationManager manager;
    private final SessionAuthenticationStrategy afterSignIn;
    private final SecurityContextRepository contexts;

    SessionController(AuthenticationManager manager, SessionAuthenticationStrategy afterSignIn, SecurityContextRepository contexts) {
        this.manager = manager;
        this.afterSignIn = afterSignIn;
        this.contexts = contexts;
    }

    @GetMapping
    User current(@AuthenticationPrincipal Account account) {
        if (account == null) throw new InsufficientAuthenticationException("никто не вошёл");
        return User.of(account);
    }

    /** Фильтр formLogin сделал бы эти четыре шага сам. Контроллер делает их явно. */
    @PostMapping
    User signIn(@Validated @RequestBody Credentials given, HttpServletRequest request, HttpServletResponse response) {
        Authentication who = manager.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(given.login(), given.password()));
        afterSignIn.onAuthentication(who, request, response);
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(who);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
        // Новая метка попадёт в cookie, только если её прочитать. Без этого первая же запись после входа получит 403.
        if (request.getAttribute(CsrfToken.class.getName()) instanceof CsrfToken token) token.getToken();
        return User.of((Account) who.getPrincipal());
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void signOut(HttpServletRequest request, HttpServletResponse response, Authentication who) {
        new SecurityContextLogoutHandler().logout(request, response, who);
        new CookieClearingLogoutHandler("SESSION").logout(request, response, who);
    }
}
