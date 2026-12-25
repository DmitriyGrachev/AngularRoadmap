package tracker.session;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;

/** Кому что можно. */
@Configuration
class SecurityConfig {
    /** Пока открыто всем. Правила появятся в уроке w18-03. */
    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        return http
            .authorizeHttpRequests(rules -> rules.anyRequest().permitAll())
            .csrf(csrf -> csrf.disable())
            .build();
    }
}
