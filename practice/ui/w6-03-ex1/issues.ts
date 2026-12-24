export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface Issue {
  id: string;
  title: string;
  status: Status;
  /** Момент в UTC, как его присылает сервер. */
  createdAt: string;
}

/** О чём карточка просит родителя. */
export interface StatusRequest {
  id: string;
  status: Status;
}

export const STATUS_LABELS: Record<Status, string> = {
  OPEN: 'Открыта',
  IN_PROGRESS: 'В работе',
  DONE: 'Закрыта',
};

export const NEXT_STATUS: Record<Status, Status> = { OPEN: 'IN_PROGRESS', IN_PROGRESS: 'DONE', DONE: 'OPEN' };

export const ACTION_LABELS: Record<Status, string> = {
  OPEN: 'Взять в работу',
  IN_PROGRESS: 'Закрыть',
  DONE: 'Открыть снова',
};

export const ISSUES: readonly Issue[] = [
  { id: 'ISS-001', title: 'Не приходит письмо', status: 'OPEN', createdAt: '2026-10-01T09:05:00Z' },
  { id: 'ISS-002', title: 'Кнопка «Сохранить» не отвечает', status: 'IN_PROGRESS', createdAt: '2026-10-02T21:40:00Z' },
  { id: 'ISS-003', title: 'Обновить справку', status: 'DONE', createdAt: '2026-10-05T07:00:00Z' },
];
