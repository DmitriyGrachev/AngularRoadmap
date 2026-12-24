import { map, type OperatorFunction } from 'rxjs';
import { explain as explainRequest } from './explain';
import type { Problem, Schema } from './schema';

/** Сервер ответил, но не то, что обещал. problems — для программиста, человеку их не показывают. */
export class BadResponse extends Error {
  constructor(readonly problems: readonly Problem[]) {
    const shown = problems.slice(0, 3).map(({ path, expected, actual }) => `${path || 'ответ'}: ожидалось ${expected}, получено ${JSON.stringify(actual)}`);
    super(`${shown.join('; ')}${problems.length > 3 ? `; и ещё ${problems.length - 3}` : ''}`);
    this.name = 'BadResponse';
  }
}

/** Пропускает дальше только то, что подошло под схему. */
export function checked<T>(schema: Schema<T>): OperatorFunction<unknown, T> {
  return map(value => {
    const result = schema(value);
    if (!result.ok) throw new BadResponse(result.problems);
    return result.value;
  });
}

/** Что сказать человеку. */
export function explain(error: unknown): string {
  return error instanceof BadResponse ? 'Сервер ответил в незнакомом виде. Обновите страницу: возможно, вышла новая версия.' : explainRequest(error);
}

/** Поможет ли повтор. Непонятный ответ и через минуту останется непонятным. */
export function canRetry(error: unknown): boolean {
  return !(error instanceof BadResponse);
}
