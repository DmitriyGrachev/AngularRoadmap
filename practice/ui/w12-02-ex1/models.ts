// Готовый файл: заявка, какой её заполняет человек.
export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface IssueDraft {
  title: string;
  description: string;
  priority: IssuePriority;
}

export const PRIORITIES: readonly { value: IssuePriority; label: string }[] = [
  { value: 'LOW', label: 'Низкая' },
  { value: 'MEDIUM', label: 'Средняя' },
  { value: 'HIGH', label: 'Высокая' },
];
