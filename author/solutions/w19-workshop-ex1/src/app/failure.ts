import { codeNote, problemOf } from './problem';

/** Чем закончилась неудачная запись: сервер точно отказал или мы не знаем, что он успел сделать. note — код обращения, если сервер его назвал. */
export type Failure = { kind: 'refused'; text: string } | { kind: 'unknown'; note: string };

export function failureOf(error: unknown): Failure {
  const { status, text, fields, requestId } = problemOf(error);
  // 400–499 — сервер прочитал запрос и отказался. Обрыв связи, 500 и ответ прокси не говорят, выполнена ли запись.
  if (status < 400 || status >= 500) return { kind: 'unknown', note: codeNote(requestId) };
  // «Проверьте поля.» без самих причин никому не поможет.
  return { kind: 'refused', text: Object.values(fields).flat().join(' ') || text };
}
