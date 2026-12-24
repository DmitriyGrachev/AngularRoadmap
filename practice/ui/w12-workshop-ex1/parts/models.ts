// Готовый файл: заявка, черновик и страница списка.
export type IssueStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';
export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH';

/** То, что заполняет человек. */
export interface IssueDraft {
  title: string;
  description: string;
  priority: IssuePriority;
}

export interface Issue extends IssueDraft {
  id: string;
  status: IssueStatus;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export const STATUSES: readonly IssueStatus[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
export const PRIORITIES: readonly IssuePriority[] = ['LOW', 'MEDIUM', 'HIGH'];
export const STATUS_LABELS: Record<IssueStatus, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };
export const PRIORITY_LABELS: Record<IssuePriority, string> = { LOW: 'Низкая', MEDIUM: 'Средняя', HIGH: 'Высокая' };
