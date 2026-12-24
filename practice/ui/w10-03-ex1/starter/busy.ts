import { HttpContextToken, type HttpInterceptorFn } from '@angular/common/http';
import { computed, Injectable, signal } from '@angular/core';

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
  // TODO: каждый начатый запрос должен быть закончен: ответом, отказом или отменой
  return next(request);
};
