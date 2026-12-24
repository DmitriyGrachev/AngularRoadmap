import type { AbstractControl, AsyncValidatorFn, ValidationErrors, ValidatorFn } from '@angular/forms';
import { of } from 'rxjs';
import type { Issues } from './issues';
import type { IssuePriority } from './models';

/** Сервер обрезает пробелы по краям и считает оставшиеся символы. Ошибки: { short: { min } }, { long: { max } }. */
export function trimmedLength(min: number, max: number): ValidatorFn {
  return () => null; // TODO
}

/** Правило двух полей: у высокой срочности описание не короче 20 символов. Ошибка: { details: true }. */
export function highNeedsDetails(form: AbstractControl<{ priority?: IssuePriority; description?: string }>): ValidationErrors | null {
  return null; // TODO
}

/** Спрашивает сервер, когда человек сделал паузу. Ошибка: { taken: true }. Не удалось узнать — не мешаем. */
export function titleFree(issues: Issues, pause = 300): AsyncValidatorFn {
  return () => of(null); // TODO
}
