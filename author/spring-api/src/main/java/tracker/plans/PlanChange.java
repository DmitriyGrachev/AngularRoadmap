package tracker.plans;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Тело PUT: план целиком и версия, которую видел человек. Строка с id = null — новая. */
public record PlanChange(Long version, @NotNull(message = "Пришлите список шагов.") @Size(max = 30, message = "Не больше 30 шагов в одной заявке.") List<@Valid @NotNull Row> items) {
    public record Row(
        String id,
        @NotNull(message = Row.TITLE) @Size(min = 1, max = 200, message = Row.TITLE) String title,
        @Min(value = 1, message = "Хотя бы одна минута.") @Max(value = 480, message = "Шаг длиннее рабочего дня. Разбейте его на части.") Integer minutes,
        boolean done
    ) {
        static final String TITLE = "От 1 до 200 символов.";

        public Row {
            title = title == null ? null : title.strip();
        }
    }
}
