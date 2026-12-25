package tracker.session;

import java.util.Map;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Два учебных человека. В настоящем приложении здесь репозиторий. */
@Component
class Accounts implements UserDetailsService {
    private final Map<String, Account> accounts;

    Accounts(PasswordEncoder encoder) {
        accounts = Map.of(
            "olga", new Account("olga", "Ольга Климова", "ADMIN", encoder.encode("olga123")),
            "ivan", new Account("ivan", "Иван Серов", "USER", encoder.encode("ivan123")));
    }

    @Override
    public UserDetails loadUserByUsername(String login) {
        Account found = accounts.get(login);
        if (found == null) throw new UsernameNotFoundException(login);
        return found;
    }
}
