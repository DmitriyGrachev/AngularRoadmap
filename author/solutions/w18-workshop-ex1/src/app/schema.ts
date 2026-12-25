/** Одно несовпадение: где, чего ждали и что пришло. */
export interface Problem { readonly path: string; readonly expected: string; readonly actual: unknown }
export type Checked<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly problems: readonly Problem[] };

/** Схема проверяет значение и помнит, какой у него тип. path — место внутри ответа: 'items[2].status'. */
export type Schema<T> = (value: unknown, path?: string) => Checked<T>;

/** Тип, который описывает схема. */
export type TypeOf<S> = S extends Schema<infer T> ? T : never;

const good = <T>(value: T): Checked<T> => ({ ok: true, value });
const bad = (path: string, expected: string, actual: unknown): Checked<never> => ({ ok: false, problems: [{ path, expected, actual }] });

export const text: Schema<string> = (value, path = '') => typeof value === 'string' ? good(value) : bad(path, 'строка', value);

/** Целое число от нуля: сколько, какая по счёту. */
export const count: Schema<number> = (value, path = '') =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? good(value) : bad(path, 'целое число от нуля', value);

/** Да или нет. */
export const flag: Schema<boolean> = (value, path = '') => typeof value === 'boolean' ? good(value) : bad(path, 'да или нет', value);

/** Момент времени по Гринвичу: '2026-10-01T09:00:00Z'. Такая дата есть в календаре. */
export const moment: Schema<string> = (value, path = '') => {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(value)) return bad(path, 'время ISO', value);
  // 30 февраля Date молча превращает в 2 марта: такое время не совпадёт само с собой.
  const time = new Date(value);
  return !Number.isNaN(time.getTime()) && time.toISOString().slice(0, 19) === value.slice(0, 19) ? good(value) : bad(path, 'время ISO', value);
};

/** Одно из перечисленных слов. */
export function oneOf<T extends string>(...known: readonly T[]): Schema<T> {
  return (value, path = '') => {
    const found = known.find(item => item === value);
    return found === undefined ? bad(path, known.join(', '), value) : good(found);
  };
}

/** То же значение или null. */
export function nullable<T>(schema: Schema<T>): Schema<T | null> {
  return (value, path) => value === null ? good(null) : schema(value, path);
}

/** Массив, в котором каждый элемент подходит под схему. Несовпадения собираются со всех элементов. */
export function list<T>(item: Schema<T>): Schema<T[]> {
  return (value, path = '') => {
    if (!Array.isArray(value)) return bad(path, 'массив', value);
    const values: T[] = [], problems: Problem[] = [];
    value.forEach((element: unknown, index) => {
      const result = item(element, `${path}[${index}]`);
      if (result.ok) values.push(result.value); else problems.push(...result.problems);
    });
    return problems.length ? { ok: false, problems } : good(values);
  };
}

/** Объект с такими полями. Незнакомые поля в результат не попадают. */
export function record<F extends Record<string, Schema<unknown>>>(fields: F): Schema<{ [K in keyof F]: TypeOf<F[K]> }> {
  return (value, path = '') => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return bad(path, 'объект', value);
    const source = new Map(Object.entries(value)), entries: [string, unknown][] = [], problems: Problem[] = [];
    for (const [name, schema] of Object.entries(fields)) {
      const result = schema(source.get(name), path ? `${path}.${name}` : name);
      if (result.ok) entries.push([name, result.value]); else problems.push(...result.problems);
    }
    // Объект собран в цикле, и компилятор за ним не уследил. Единственное «as» на всё приложение, и оно под проверкой.
    return problems.length ? { ok: false, problems } : good(Object.fromEntries(entries) as { [K in keyof F]: TypeOf<F[K]> });
  };
}
