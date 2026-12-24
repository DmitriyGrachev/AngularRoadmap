export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface Issue {
  id: string;
  title: string;
  status: Status;
  assignee: string | null;
  dueDate?: string;
}

/** Страница любых элементов. total — сколько их всего, а не на этой странице. */
export interface Page<T> {
  items: T[];
  total: number;
}

/** Готовый класс. path — место в данных: 'ответ.items[2].status'. */
export class DataError extends Error {
  readonly path: string;

  constructor(path: string, expected: string, value: unknown) {
    super(`${path}: ожидалось ${expected}, получено ${JSON.stringify(value)}`);
    this.name = 'DataError';
    this.path = path;
  }
}

const STATUSES: readonly Status[] = ['OPEN', 'IN_PROGRESS', 'DONE'];

function record(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) throw new DataError(path, 'объект', value);
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, path: string): string {
  if (typeof value !== 'string') throw new DataError(path, 'строка', value);
  return value;
}

function status(value: unknown, path: string): Status {
  const known = STATUSES.find(item => item === value);
  if (known === undefined) throw new DataError(path, STATUSES.join(', '), value);
  return known;
}

/** Проверенная заявка: новый объект только с известными полями. */
export function parseIssue(value: unknown, path = 'ответ'): Issue {
  const source = record(value, path);
  const issue: Issue = {
    id: text(source.id, `${path}.id`),
    title: text(source.title, `${path}.title`),
    status: status(source.status, `${path}.status`),
    assignee: source.assignee === null ? null : text(source.assignee, `${path}.assignee`),
  };
  if (source.dueDate !== undefined) issue.dueDate = text(source.dueDate, `${path}.dueDate`);
  return issue;
}

/** Проверенная страница. Элементы разбирает parseItem: ему передают значение и его место. */
export function parsePage<T>(value: unknown, parseItem: (value: unknown, path: string) => T, path = 'ответ'): Page<T> {
  const { items, total } = record(value, path);
  if (!Array.isArray(items)) throw new DataError(`${path}.items`, 'массив', items);
  if (typeof total !== 'number' || !Number.isInteger(total) || total < 0) throw new DataError(`${path}.total`, 'целое число от нуля', total);
  return { items: items.map((item, index) => parseItem(item, `${path}.items[${index}]`)), total };
}
