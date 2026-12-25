package tracker.plans;

import java.util.List;

public record PlanView(List<Step> items) {
    static PlanView of(Plan plan) {
        return new PlanView(List.copyOf(plan.getSteps()));
    }
}
