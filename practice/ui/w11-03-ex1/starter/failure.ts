import { explain } from './explain';

/** Чем закончилась неудачная запись: сервер точно отказал или мы не знаем, что он успел сделать. */
export type Failure = { kind: 'refused'; text: string } | { kind: 'unknown' };

export function failureOf(error: unknown): Failure {
  return { kind: 'refused', text: explain(error) }; // TODO
}
