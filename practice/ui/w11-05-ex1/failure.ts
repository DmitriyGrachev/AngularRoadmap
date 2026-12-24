// Готовый файл: итог занятия w11-03.
import { HttpErrorResponse } from '@angular/common/http';
import { explain } from './explain';

/** Чем закончилась неудачная запись: сервер точно отказал или мы не знаем, что он успел сделать. */
export type Failure = { kind: 'refused'; text: string } | { kind: 'unknown' };

export function failureOf(error: unknown): Failure {
  // 400–499 — сервер прочитал запрос и отказался. Обрыв связи, 500 и ответ прокси не говорят, выполнена ли запись.
  const refused = error instanceof HttpErrorResponse && error.status >= 400 && error.status < 500;
  return refused ? { kind: 'refused', text: explain(error) } : { kind: 'unknown' };
}
