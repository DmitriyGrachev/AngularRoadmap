// Готовый файл: адрес → что спросить у сервера.
import { type IssueStatus, STATUSES } from './models';

export const SORT_KEYS = ['title', 'priority', 'created'] as const;
export const PAGE_SIZES: readonly number[] = [5, 10, 25];

/** Все значения уже проверены. page — с нуля, как у сервера и листалки. */
export interface IssueQuery {
  q: string;
  status: IssueStatus | '';
  sort: (typeof SORT_KEYS)[number];
  dir: 'asc' | 'desc';
  page: number;
  size: number;
}

/** Адрес пишет человек: непонятное значение становится обычным. */
export function readQuery(address: Partial<Record<keyof IssueQuery, string>>): IssueQuery {
  const page = Number(address.page), size = Number(address.size);
  return {
    q: address.q ?? '',
    status: STATUSES.find(status => status === address.status) ?? '',
    sort: SORT_KEYS.find(key => key === address.sort) ?? 'created',
    dir: address.dir === 'asc' ? 'asc' : 'desc',
    page: Number.isInteger(page) && page > 0 ? page - 1 : 0,
    size: PAGE_SIZES.includes(size) ? size : 10,
  };
}
