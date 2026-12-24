// Готовый файл: договор с сервером, см. practice/issue-api/README.md
export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type IssueStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';

/** Что присылает человек. Номер, дату и статус назначит сервер. */
export interface IssueDraft {
  title: string;
  description: string;
  priority: IssuePriority;
}

export interface Issue extends IssueDraft {
  id: string;
  status: IssueStatus;
  /** Дата приходит строкой: 2026-10-01T08:00:00Z */
  createdAt: string;
}

export const PRIORITIES: readonly { value: IssuePriority; label: string }[] = [
  { value: 'LOW', label: 'Низкая' },
  { value: 'MEDIUM', label: 'Средняя' },
  { value: 'HIGH', label: 'Высокая' },
];
