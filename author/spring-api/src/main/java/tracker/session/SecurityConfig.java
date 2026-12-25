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
    /** Отказы фильтров идут туда же, куда исключения контроллеров: в Problems. */
    @Bean
    SecurityFilterChain api(HttpSecurity http, @Qualifier("handlerExceptionResolver") HandlerExceptionResolver problems) throws Exception {
        return http
            .authorizeHttpRequests(rules -> rules
                .requestMatchers("/api/session").permitAll()
                .requestMatchers(HttpMethod.DELETE, "/api/issues/*").hasRole("ADMIN")
                .requestMatchers("/api/**").authenticated()
                // Страница, скрипты и стили. Секретов в них нет, а без них человек не увидит и форму входа.
                .anyRequest().permitAll())
            .csrf(csrf -> csrf.spa())
            .exceptionHandling(refusal -> refusal
                .authenticationEntryPoint((request, response, error) -> problems.resolveException(request, response, null, error))
                .accessDeniedHandler((request, response, error) -> problems.resolveException(request, response, null, error)))
            .build();
    }
}
