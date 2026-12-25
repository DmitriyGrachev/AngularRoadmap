package tracker.issues;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Ключ, с которым заявку уже создали. По нему узнаём повтор того же запроса. */
@Entity
@Table(name = "creation_keys")
public class CreationKey {
    @Id
    private String id;
    private String issue;

    protected CreationKey() {}

    public CreationKey(String id, String issue) {
        this.id = id;
        this.issue = issue;
    }

    public String getIssue() { return issue; }
}
