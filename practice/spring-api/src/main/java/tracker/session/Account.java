package tracker.session;

import java.util.Collection;
import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.userdetails.UserDetails;

/** Тот, кто вошёл. */
public record Account(String login, String name, String role, String password) implements UserDetails {
    @Override public Collection<? extends GrantedAuthority> getAuthorities() { return AuthorityUtils.createAuthorityList(List.of("ROLE_" + role)); }
    @Override public String getUsername() { return login; }
    @Override public String getPassword() { return password; }
}
