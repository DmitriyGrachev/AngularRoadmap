export type Status = 'OPEN' | 'DONE';

export interface Issue {
  id: string;
  title: string;
  status: Status;
  note: string;
}

export const STATUS_LABELS: Record<Status, string> = { OPEN: 'Открыта', DONE: 'Закрыта' };
