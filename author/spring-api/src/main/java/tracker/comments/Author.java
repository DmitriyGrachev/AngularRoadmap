package tracker.comments;

import jakarta.persistence.Embeddable;
import tracker.session.Account;

/** Кто написал. Имя — на день записи: в старом разговоре люди остаются теми, кем были. */
@Embeddable
public record Author(String login, String name) {
    static Author of(Account account) { return new Author(account.login(), account.name()); }
}
