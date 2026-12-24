// Готовый файл: заявка, страница списка и порядок сортировки.
export type IssueStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';
export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Issue {
  id: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export type SortKey = 'title' | 'priority' | 'created';

/** Что спрашивают у сервера. page — с нуля. */
export interface IssueQuery {
  page: number;
  size: number;
  sort: SortKey;
  dir: 'asc' | 'desc';
}

export const SORT_KEYS: readonly SortKey[] = ['title', 'priority', 'created'];
export const PAGE_SIZES: readonly number[] = [5, 10, 25];
export const STATUS_LABELS: Record<IssueStatus, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };
export const PRIORITY_LABELS: Record<IssuePriority, string> = { HIGH: 'Высокий', MEDIUM: 'Средний', LOW: 'Низкий' };
