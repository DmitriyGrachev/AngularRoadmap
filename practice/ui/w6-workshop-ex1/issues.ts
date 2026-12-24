export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Issue {
  id: string;
  title: string;
  status: Status;
  priority: Priority;
}

/** Просьба перенести заявку. */
export interface Move {
  id: string;
  status: Status;
}

/** Порядок колонок. */
export const STATUSES: readonly Status[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
export const STATUS_LABELS: Record<Status, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };
export const PRIORITIES: readonly Priority[] = ['LOW', 'MEDIUM', 'HIGH'];
export const PRIORITY_LABELS: Record<Priority, string> = { LOW: 'Низкая', MEDIUM: 'Средняя', HIGH: 'Высокая' };

/** Сколько заявок можно вести одновременно. */
export const WIP_LIMIT = 3;

export const ISSUES: readonly Issue[] = [
  { id: 'ISS-001', title: 'Не приходит письмо', status: 'OPEN', priority: 'HIGH' },
  { id: 'ISS-002', title: 'Кнопка «Сохранить» не отвечает', status: 'IN_PROGRESS', priority: 'HIGH' },
  { id: 'ISS-003', title: 'Обновить справку', status: 'DONE', priority: 'LOW' },
  { id: 'ISS-004', title: 'Письмо приходит дважды', status: 'OPEN', priority: 'MEDIUM' },
  { id: 'ISS-005', title: 'Фильтр забывает выбор', status: 'OPEN', priority: 'LOW' },
  { id: 'ISS-006', title: 'Опечатка в письме', status: 'DONE', priority: 'LOW' },
  { id: 'ISS-007', title: 'Долго открывается отчёт', status: 'IN_PROGRESS', priority: 'MEDIUM' },
  { id: 'ISS-008', title: 'Не видно кнопку на телефоне', status: 'OPEN', priority: 'HIGH' },
  { id: 'ISS-009', title: 'Добавить тёмную тему', status: 'OPEN', priority: 'LOW' },
  { id: 'ISS-010', title: 'Отчёт теряет последнюю строку', status: 'DONE', priority: 'HIGH' },
];
