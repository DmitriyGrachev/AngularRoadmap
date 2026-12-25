// Готовый файл: срочность заявки.
export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH';

export const PRIORITIES: readonly { value: IssuePriority; label: string }[] = [
  { value: 'LOW', label: 'Низкая' },
  { value: 'MEDIUM', label: 'Средняя' },
  { value: 'HIGH', label: 'Высокая' },
];
