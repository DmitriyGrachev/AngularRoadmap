package tracker.plans;

import java.util.List;

/** version = null значит, что плана ещё нет. */
public record PlanView(Long version, List<Step> items) {
    static PlanView of(Plan plan) {
        return new PlanView(plan.getVersion(), List.copyOf(plan.getSteps()));
    }
}
