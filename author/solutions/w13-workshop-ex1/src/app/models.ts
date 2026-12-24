export type IssueStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';
export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Issue {
  id: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  /** Время создания: '2026-10-01T09:00:00Z'. */
  createdAt: string;
}

/** Что набирает человек. Номер, дату и статус новой заявки назначает сервер. */
export type IssueDraft = Pick<Issue, 'title' | 'description' | 'priority'>;
/** Что можно изменить у существующей. Поля, которых здесь нет, сервер оставит прежними. */
export type IssueChanges = Partial<IssueDraft & Pick<Issue, 'status'>>;

export const STATUSES: readonly IssueStatus[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
export const STATUS_LABELS: Record<IssueStatus, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };

/** От срочных к несрочным. */
export const PRIORITIES: readonly IssuePriority[] = ['HIGH', 'MEDIUM', 'LOW'];
export const PRIORITY_LABELS: Record<IssuePriority, string> = { HIGH: 'Высокий', MEDIUM: 'Средний', LOW: 'Низкий' };

/** Одна страница списка. total — сколько найдено всего, а не на этой странице. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}
