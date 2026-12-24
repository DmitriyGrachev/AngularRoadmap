export interface Issue {
  title: string;
  /** Момент создания, как его присылает Java: Instant в виде строки. */
  createdAt: string;
  comments: number;
  /** Затрачено часов. */
  hours: number;
  urgent: boolean;
}

const minute = 60_000;
const ago = (minutes: number): string => new Date(Date.now() - minutes * minute).toISOString();

export const ISSUES: readonly Issue[] = [
  { title: 'Не приходит письмо', createdAt: ago(3), comments: 1, hours: 0.5, urgent: true },
  { title: 'Фильтр забывает выбор', createdAt: ago(200), comments: 3, hours: 7.25, urgent: false },
  { title: 'Обновить справку', createdAt: ago(9000), comments: 12, hours: 1240, urgent: false },
];
