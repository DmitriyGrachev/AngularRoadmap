export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface Issue {
  id: string;
  title: string;
  status: Status;
}

export const STATUS_LABELS: Record<Status, string> = {
  OPEN: 'Открыта',
  IN_PROGRESS: 'В работе',
  DONE: 'Закрыта',
};

export const ISSUES: readonly Issue[] = [
  { id: 'ISS-001', title: 'Не приходит письмо', status: 'OPEN' },
  { id: 'ISS-002', title: 'Кнопка <b>Сохранить</b> не отвечает', status: 'IN_PROGRESS' },
  { id: 'ISS-003', title: 'Обновить справку', status: 'DONE' },
];
