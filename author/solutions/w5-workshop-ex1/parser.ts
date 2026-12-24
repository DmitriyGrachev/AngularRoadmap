import type { Issue, Page, Priority, Status } from './model.ts';

const STATUSES: readonly Status[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
const PRIORITIES: readonly Priority[] = ['LOW', 'MEDIUM', 'HIGH'];

export class DataError extends Error {
  readonly path: string;

  constructor(path: string, expected: string, value: unknown) {
    super(`${path}: ожидалось ${expected}, получено ${JSON.stringify(value)}`);
    this.name = 'DataError';
    this.path = path;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) throw new DataError(path, 'объект', value);
  return value;
}

function text(value: unknown, path: string): string {
  if (typeof value !== 'string') throw new DataError(path, 'строка', value);
  return value;
}

function oneOf<T extends string>(known: readonly T[], value: unknown, path: string): T {
  const found = known.find(item => item === value);
  if (found === undefined) throw new DataError(path, known.join(', '), value);
  return found;
}

export function parseIssue(value: unknown, path = 'ответ'): Issue {
  const source = record(value, path);
  return {
    id: text(source.id, `${path}.id`),
    title: text(source.title, `${path}.title`),
    description: text(source.description, `${path}.description`),
    status: oneOf(STATUSES, source.status, `${path}.status`),
    priority: oneOf(PRIORITIES, source.priority, `${path}.priority`),
    createdAt: text(source.createdAt, `${path}.createdAt`),
  };
}

export function parsePage<T>(value: unknown, parseItem: (value: unknown, path: string) => T, path = 'ответ'): Page<T> {
  const { items, total } = record(value, path);
  if (!Array.isArray(items)) throw new DataError(`${path}.items`, 'массив', items);
  if (typeof total !== 'number' || !Number.isInteger(total) || total < 0) throw new DataError(`${path}.total`, 'целое число от нуля', total);
  return { items: items.map((item, index) => parseItem(item, `${path}.items[${index}]`)), total };
}

/** Тело ошибки: сервер обещает message, но прокси может прислать что угодно. */
export function parseMessage(value: unknown): string | undefined {
  return isRecord(value) && typeof value.message === 'string' ? value.message : undefined;
}
