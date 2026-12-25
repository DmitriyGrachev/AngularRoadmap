package tracker.plans;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.util.ArrayList;
import java.util.List;

/** Шаги одной заявки. Их читают и заменяют только вместе, поэтому сущность — план, а не шаг. */
@Entity
@Table(name = "plans")
public class Plan {
    @Id
    private String issue;

    @ElementCollection
    @CollectionTable(name = "steps", joinColumns = @JoinColumn(name = "issue"))
    @OrderColumn(name = "position")
    private List<Step> steps = new ArrayList<>();

    /** null, пока план не сохранён ни разу. Растёт и тогда, когда меняются только шаги: список принадлежит плану. */
    @Version
    private Long version;

    protected Plan() {}

    public Plan(String issue) { this.issue = issue; }

    public void replace(List<Step> next) {
        steps.clear();
        steps.addAll(next);
    }

    public List<Step> getSteps() { return steps; }
    public Long getVersion() { return version; }
}
