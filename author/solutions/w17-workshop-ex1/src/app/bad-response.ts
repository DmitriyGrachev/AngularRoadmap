import { map, type OperatorFunction } from 'rxjs';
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
    if (result.ok) return result.value;
    const error = new BadResponse(result.problems);
    // Человек увидит просьбу обновить страницу, а здесь останется причина.
    console.error(error);
    throw error;
  });
}
