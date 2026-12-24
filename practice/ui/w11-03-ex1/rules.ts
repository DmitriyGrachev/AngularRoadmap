// Готовый файл: итог занятия w11-02.
import type { AbstractControl, AsyncValidatorFn, ValidationErrors, ValidatorFn } from '@angular/forms';
import { catchError, map, of, switchMap, timer } from 'rxjs';
import type { Issues } from './issues';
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

/** Спрашивает сервер, когда человек сделал паузу. Ошибка: { taken: true }. Не удалось узнать — не мешаем. */
export function titleFree(issues: Issues, pause = 300): AsyncValidatorFn {
  // Новый символ — новая проверка, а от прежней Angular отписывается. Поэтому timer работает как debounceTime.
  return control => timer(pause).pipe(
    switchMap(() => issues.isTaken(String(control.value).trim())),
    map(taken => taken ? { taken: true } : null),
    // Проверка — подсказка. Окончательно решит сервер при сохранении.
    catchError(() => of(null)),
  );
}
