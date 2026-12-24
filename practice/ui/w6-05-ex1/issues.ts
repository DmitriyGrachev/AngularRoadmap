export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Issue {
  id: string;
  title: string;
  priority: Priority;
  /** Готовность от 0 до 100. */
  progress: number;
  /** Срок прошёл. */
  overdue: boolean;
  assignee: { name: string } | null;
}

export type ListState =
  | { kind: 'loading' }
  | { kind: 'failed'; message: string }
  | { kind: 'ready'; issues: readonly Issue[] };

export const PRIORITY_LABELS: Record<Priority, string> = { LOW: 'Низкая', MEDIUM: 'Средняя', HIGH: 'Высокая' };

export const ISSUES: readonly Issue[] = [
  { id: 'ISS-001', title: 'Не приходит письмо', priority: 'HIGH', progress: 40, overdue: true, assignee: { name: 'Анна' } },
  { id: 'ISS-002', title: 'Кнопка «Сохранить» не отвечает', priority: 'MEDIUM', progress: 0, overdue: false, assignee: null },
  { id: 'ISS-003', title: 'Обновить справку', priority: 'LOW', progress: 100, overdue: false, assignee: { name: 'Борис' } },
];
