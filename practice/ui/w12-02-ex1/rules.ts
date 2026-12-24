// Готовый файл: правила из занятия w11-02, без запроса к серверу.
import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import type { IssuePriority } from './models';

/** Сервер обрезает пробелы по краям и считает оставшиеся символы. Ошибки: { short: { min } }, { long: { max } }. */
export function trimmedLength(min: number, max: number): ValidatorFn {
  return control => {
    const { length } = String(control.value).trim();
    if (length < min) return { short: { min } };
    return length > max ? { long: { max } } : null;
  };
}

/** Правило двух полей: у высокой срочности описание не короче 20 символов. Ошибка: { details: true }. */
export function highNeedsDetails(form: AbstractControl<{ priority?: IssuePriority; description?: string }>): ValidationErrors | null {
  const { priority, description = '' } = form.value;
  return priority === 'HIGH' && description.trim().length < 20 ? { details: true } : null;
}
