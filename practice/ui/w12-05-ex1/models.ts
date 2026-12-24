// Готовый файл: карточка доски.
export type IssueStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface Issue {
  id: string;
  title: string;
  status: IssueStatus;
}

/** Колонки доски слева направо. */
export const STATUSES: readonly IssueStatus[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
export const STATUS_LABELS: Record<IssueStatus, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };
