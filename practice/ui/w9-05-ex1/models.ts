// Готовый файл: договор с сервером, см. practice/issue-api/README.md
export const STATUSES = ['OPEN', 'IN_PROGRESS', 'DONE'] as const;
export type IssueStatus = (typeof STATUSES)[number];
export type IssuePriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface Issue {
  id: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  /** Дата приходит строкой: 2026-10-01T08:00:00Z */
  createdAt: string;
}

/** Одна страница списка. total — сколько найдено всего, а не на этой странице. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface IssueQuery {
  /** Счёт с нуля. */
  page: number;
  status?: IssueStatus | null;
  priority?: IssuePriority | null;
  q?: string;
}

/** Номер, статус и дату назначает сервер. */
export interface NewIssue {
  title: string;
  description: string;
  priority: IssuePriority;
}
