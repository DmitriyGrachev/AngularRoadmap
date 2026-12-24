export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface Issue {
  id: string;
  title: string;
  status: Status;
}

export const STATUSES: readonly Status[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
export const STATUS_LABELS: Record<Status, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };

export const ISSUES: readonly Issue[] = [
  { id: 'ISS-001', title: 'Не приходит письмо', status: 'OPEN' },
  { id: 'ISS-002', title: 'Обновить справку', status: 'DONE' },
  { id: 'ISS-003', title: 'Фильтр забывает выбор', status: 'OPEN' },
  { id: 'ISS-004', title: 'Долго открывается отчёт', status: 'IN_PROGRESS' },
];
