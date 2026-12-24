import { HttpErrorResponse } from '@angular/common/http';
import { BadResponse } from './bad-response';

/** Что сказать человеку о неудавшемся запросе. */
export function explain(error: unknown): string {
  if (error instanceof BadResponse) return 'Сервер ответил в незнакомом виде. Обновите страницу: возможно, вышла новая версия.';
  if (!(error instanceof HttpErrorResponse)) return 'Непредвиденная ошибка. Обновите страницу.';
  if (error.status === 0) return 'Нет связи с сервером.';
  // Тело ответа приходит извне: в нём может оказаться что угодно.
  const body: unknown = error.error;
  if (typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string') return body.message;
  return `Сервер ответил ошибкой ${error.status}.`;
}
