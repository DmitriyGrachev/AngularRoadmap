package tracker.comments;

import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import tracker.issues.Issue;

/** Комментарий не правят: его можно только добавить и удалить. */
@Entity
@Table(name = "comments")
public class Comment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Заявку удалили — комментарии удалит сама база, каким бы путём это ни случилось. Иначе они достанутся следующей заявке с тем же номером. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Issue issue;

    @Embedded
    private Author author;

    @Column(length = NewComment.LONGEST)
    private String text;
    private Instant createdAt;

    /** Ключ запроса, который его создал. Два одинаковых база не примет. */
    @Column(unique = true)
    private String creationKey;

    protected Comment() {}

    Comment(Issue issue, Author author, String text, Instant createdAt, String creationKey) {
        this.issue = issue;
        this.author = author;
        this.text = text;
        this.createdAt = createdAt;
        this.creationKey = creationKey;
    }

    Long getId() { return id; }
    Author getAuthor() { return author; }
    String getText() { return text; }
    Instant getCreatedAt() { return createdAt; }
}
