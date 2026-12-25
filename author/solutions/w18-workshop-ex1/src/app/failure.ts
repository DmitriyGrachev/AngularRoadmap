import { problemOf } from './problem';

/** Чем закончилась неудачная запись: сервер точно отказал или мы не знаем, что он успел сделать. */
export type Failure = { kind: 'refused'; text: string } | { kind: 'unknown' };

export function failureOf(error: unknown): Failure {
  const { status, text } = problemOf(error);
  // 400–499 — сервер прочитал запрос и отказался. Обрыв связи, 500 и ответ прокси не говорят, выполнена ли запись.
  return status >= 400 && status < 500 ? { kind: 'refused', text } : { kind: 'unknown' };
}
