package tracker.issues;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface IssueRepository extends JpaRepository<Issue, String>, JpaSpecificationExecutor<Issue> {
    @Query("select count(i) > 0 from Issue i where lower(i.title) = lower(:title) and (:except is null or i.id <> :except)")
    boolean taken(String title, String except);

    @Query("select new tracker.issues.Total(i.status, count(i)) from Issue i group by i.status")
    List<Total> totals();

    /** Номер из «ISS-032» — всё, что после пятого знака. */
    @Query("select coalesce(max(cast(substring(i.id, 5) as integer)), 0) from Issue i")
    int lastNumber();
}
