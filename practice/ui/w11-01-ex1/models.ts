// Готовый файл: что нужно серверу для новой заявки. Номер, дату и статус он назначит сам.
export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface IssueDraft {
  title: string;
  description: string;
  priority: IssuePriority;
}

export const PRIORITIES: readonly { value: IssuePriority; label: string }[] = [
  { value: 'LOW', label: 'Низкая' },
  { value: 'MEDIUM', label: 'Обычная' },
  { value: 'HIGH', label: 'Высокая' },
];
