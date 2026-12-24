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

/** Проверенная заявка: новый объект только с известными полями. */
export function parseIssue(value: unknown, path = 'ответ'): Issue {
  // TODO: сейчас это обещание, а не проверка.
  return value as Issue;
}

/** Проверенная страница. Элементы разбирает parseItem: ему передают значение и его место. */
export function parsePage<T>(value: unknown, parseItem: (value: unknown, path: string) => T, path = 'ответ'): Page<T> {
  // TODO
  return value as Page<T>;
}
