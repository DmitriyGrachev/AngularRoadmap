package tracker.plans;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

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
        return plans.replace(id, given);
    }
}
