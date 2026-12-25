package tracker.session;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.servlet.HandlerExceptionResolver;

/** Кому что можно. */
@Configuration
class SecurityConfig {
    /** Что странице можно загружать и выполнять. Внедрённый скрипт браузер не запустит. */
    private static final String CONTENT = String.join("; ",
        "default-src 'self'",
        // Стили компонентов Angular вставляет в страницу сам, без этого разрешения она останется без них.
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'");

    /** Отказы фильтров идут туда же, куда исключения контроллеров: в Problems. */
    @Bean
    SecurityFilterChain api(HttpSecurity http, @Qualifier("handlerExceptionResolver") HandlerExceptionResolver problems) throws Exception {
        return http
            .authorizeHttpRequests(rules -> rules
                .requestMatchers("/api/session").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/crashes").permitAll()
                .requestMatchers(HttpMethod.DELETE, "/api/issues/*").hasRole("ADMIN")
                .requestMatchers("/api/**").authenticated()
                // Страница, скрипты и стили. Секретов в них нет, а без них человек не увидит и форму входа.
                .anyRequest().permitAll())
            // sendBeacon не умеет заголовков, а подделать отчёт о сбое незачем: он попадает только в журнал.
            .csrf(csrf -> csrf.spa().ignoringRequestMatchers("/api/crashes"))
            .headers(headers -> headers.contentSecurityPolicy(policy -> policy.policyDirectives(CONTENT)))
            .exceptionHandling(refusal -> refusal
                .authenticationEntryPoint((request, response, error) -> problems.resolveException(request, response, null, error))
                .accessDeniedHandler((request, response, error) -> problems.resolveException(request, response, null, error)))
            .build();
    }
}
