/** Одно несовпадение: где, чего ждали и что пришло. */
export interface Problem { readonly path: string; readonly expected: string; readonly actual: unknown }
export type Checked<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly problems: readonly Problem[] };

/** Схема проверяет значение и помнит, какой у него тип. path — место внутри ответа: 'items[2].status'. */
export type Schema<T> = (value: unknown, path?: string) => Checked<T>;

/** Тип, который описывает схема. */
// TODO: TypeOf<Schema<string>> — это string
export type TypeOf<S> = never;

const good = <T>(value: T): Checked<T> => ({ ok: true, value });
const bad = (path: string, expected: string, actual: unknown): Checked<never> => ({ ok: false, problems: [{ path, expected, actual }] });

export const text: Schema<string> = (value, path = '') => typeof value === 'string' ? good(value) : bad(path, 'строка', value);

/** Целое число от нуля: сколько, какая по счёту. */
export const count: Schema<number> = (value, path = '') => bad(path, 'целое число от нуля', value); // TODO

/** Момент времени по Гринвичу: '2026-10-01T09:00:00Z'. Такая дата есть в календаре. */
export const moment: Schema<string> = (value, path = '') => bad(path, 'время ISO', value); // TODO

/** Одно из перечисленных слов. */
export function oneOf<T extends string>(...known: readonly T[]): Schema<T> {
  return (value, path = '') => bad(path, known.join(', '), value); // TODO
}

/** То же значение или null. */
export function nullable<T>(schema: Schema<T>): Schema<T | null> {
  return schema; // TODO
}

/** Массив, в котором каждый элемент подходит под схему. Несовпадения собираются со всех элементов. */
export function list<T>(item: Schema<T>): Schema<T[]> {
  return (value, path = '') => bad(path, 'массив', value); // TODO
}

/** Объект с такими полями. Незнакомые поля в результат не попадают. */
export function record<F extends Record<string, Schema<unknown>>>(fields: F): Schema<{ [K in keyof F]: TypeOf<F[K]> }> {
  return (value, path = '') => bad(path, 'объект', value); // TODO
}
