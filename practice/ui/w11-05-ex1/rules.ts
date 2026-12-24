// Готовый файл: правила занятия w11-02. titleFree теперь знает, что у существующей заявки уже есть название.
import type { AbstractControl, AsyncValidatorFn, ValidationErrors, ValidatorFn } from '@angular/forms';
import { catchError, map, of, switchMap, timer } from 'rxjs';
import type { Issues } from './issues';
import type { Issue, IssuePriority } from './models';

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

/** Спрашивает сервер, когда человек сделал паузу. own — заявка, которую правят: её собственное название не занято. */
export function titleFree(issues: Issues, own: () => Issue | undefined = () => undefined, pause = 300): AsyncValidatorFn {
  return control => {
    const title = String(control.value).trim(), issue = own();
    if (title === issue?.title) return of(null);
    return timer(pause).pipe(
      switchMap(() => issues.isTaken(title, issue?.id)),
      map(taken => taken ? { taken: true } : null),
      catchError(() => of(null)),
    );
  };
}
