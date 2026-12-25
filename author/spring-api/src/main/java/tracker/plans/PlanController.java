package tracker.plans;

import jakarta.validation.Valid;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tracker.problems.Conflict;

@RestController
@RequestMapping("/api/issues/{id}/steps")
class PlanController {
    private final PlanService plans;

    PlanController(PlanService plans) {
        this.plans = plans;
    }

    @GetMapping
    PlanView one(@PathVariable String id) {
        return plans.one(id);
    }

    @PutMapping
    PlanView replace(@PathVariable String id, @Valid @RequestBody PlanChange given) {
        try {
            return plans.replace(id, given);
        } catch (ObjectOptimisticLockingFailureException | DataIntegrityViolationException late) {
            // Второй случай — двое составили первый план одновременно: версий ещё нет, спорит первичный ключ.
            throw new Conflict(plans.one(id));
        }
    }
}
