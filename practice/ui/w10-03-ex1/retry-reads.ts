import type { HttpInterceptorFn } from '@angular/common/http';
import { InjectionToken } from '@angular/core';

/** Пауза перед первым повтором. Перед вторым — вдвое дольше. */
export const RETRY_DELAY = new InjectionToken<number>('RETRY_DELAY', { factory: () => 300 });

/** Перегруженный сервер (503) просит подождать. Чтение можно повторить, запись — нет. */
export const retryReads: HttpInterceptorFn = (request, next) => {
  // TODO: не больше двух повторов
  return next(request);
};
