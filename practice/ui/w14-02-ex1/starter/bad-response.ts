import { map, type OperatorFunction } from 'rxjs';
import { explain as explainRequest } from './explain';
import type { Problem, Schema } from './schema';

/** Сервер ответил, но не то, что обещал. problems — для программиста, человеку их не показывают. */
export class BadResponse extends Error {
  constructor(readonly problems: readonly Problem[]) {
    super('TODO: первые три несовпадения словами');
    this.name = 'BadResponse';
  }
}

/** Пропускает дальше только то, что подошло под схему. */
export function checked<T>(schema: Schema<T>): OperatorFunction<unknown, T> {
  return map(() => { throw new Error('checked ещё не написана'); }); // TODO
}

/** Что сказать человеку. */
export function explain(error: unknown): string {
  return explainRequest(error); // TODO: непонятный ответ
}

/** Поможет ли повтор. Непонятный ответ и через минуту останется непонятным. */
export function canRetry(error: unknown): boolean {
  return true; // TODO
}
