// Готовый файл: заявка и черновик новой.
export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_LABELS: Record<Priority, string> = { LOW: 'Низкая', MEDIUM: 'Обычная', HIGH: 'Высокая' };

export interface NewIssue {
  readonly title: string;
  readonly description: string;
  readonly priority: Priority;
}
export interface Issue extends NewIssue {
  readonly id: string;
  readonly status: 'OPEN' | 'IN_PROGRESS' | 'DONE';
  readonly createdAt: string;
}
