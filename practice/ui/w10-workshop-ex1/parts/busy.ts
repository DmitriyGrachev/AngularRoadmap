// Готовый файл: итог занятия w10-03.
import { HttpContextToken, type HttpInterceptorFn } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { finalize } from 'rxjs';

/** Запрос в фоне: человек его не ждёт, и показывать его не нужно. */
export const BACKGROUND = new HttpContextToken<boolean>(() => false);

/** Сколько запросов человек сейчас ждёт. */
@Injectable({ providedIn: 'root' })
export class Busy {
  private readonly count = signal(0);
  readonly active = computed(() => this.count() > 0);

  start(): void { this.count.update(count => count + 1); }
  finish(): void { this.count.update(count => count - 1); }
}

/** Считает запросы, которых ждёт человек. */
export const trackBusy: HttpInterceptorFn = (request, next) => {
  if (request.context.get(BACKGROUND)) return next(request);
  const busy = inject(Busy);
  busy.start();
  // finalize срабатывает один раз при любом исходе, в том числе при отмене.
  return next(request).pipe(finalize(() => busy.finish()));
};
