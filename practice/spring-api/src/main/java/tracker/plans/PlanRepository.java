package tracker.plans;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface PlanRepository extends JpaRepository<Plan, String> {
    /** Номер из «s-7» — всё, что после второго знака. */
    @Query("select coalesce(max(cast(substring(s.id, 3) as integer)), 0) from Plan p join p.steps s")
    long lastStep();
}
