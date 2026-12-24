// Шаг 1. Модели данных. Таблица полей — в README.md.

export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface Issue {
  // TODO: title, description, status, priority, createdAt
  id: string;
}

// TODO: Priority, NewIssue, IssuePatch, Page<T>, IssueQuery, ListState
