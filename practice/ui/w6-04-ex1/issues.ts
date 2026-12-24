export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface Issue {
  id: string;
  title: string;
  status: Status;
}

export const STATUSES: readonly Status[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
export const STATUS_LABELS: Record<Status, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };
export const NEXT_STATUS: Record<Status, Status> = { OPEN: 'IN_PROGRESS', IN_PROGRESS: 'DONE', DONE: 'OPEN' };

export const ISSUES: readonly Issue[] = [
  { id: 'ISS-001', title: 'Не приходит письмо', status: 'OPEN' },
  { id: 'ISS-002', title: 'Кнопка «Сохранить» не отвечает', status: 'IN_PROGRESS' },
  { id: 'ISS-003', title: 'Обновить справку', status: 'DONE' },
  { id: 'ISS-004', title: 'Письмо приходит дважды', status: 'OPEN' },
  { id: 'ISS-005', title: 'Фильтр забывает выбор', status: 'OPEN' },
  { id: 'ISS-006', title: 'Опечатка в письме', status: 'DONE' },
];
