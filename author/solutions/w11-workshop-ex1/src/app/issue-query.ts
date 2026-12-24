import { type IssuePriority, type IssueStatus, PRIORITIES, STATUSES } from './models';

export const PAGE_SIZE = 10;
export const SORTS = ['new', 'title', 'priority'] as const;
export type IssueSort = (typeof SORTS)[number];

/** Что показать в списке. Все значения уже проверены. */
export interface IssueQuery {
  status: IssueStatus | null;
  priority: IssuePriority | null;
  q: string;
  sort: IssueSort;
  /** Счёт с единицы, как в адресе. */
  page: number;
}

/** Адрес приходит извне: непонятное значение становится обычным. */
export function readQuery(address: Partial<Record<keyof IssueQuery, string>>): IssueQuery {
  const page = Number(address.page);
  return {
    status: STATUSES.find(status => status === address.status) ?? null,
    priority: PRIORITIES.find(priority => priority === address.priority) ?? null,
    q: address.q ?? '',
    sort: SORTS.find(sort => sort === address.sort) ?? 'new',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** Договор с сервером: страницы с нуля, незаданное не отправляется. */
export function toParams({ status, priority, q, sort, page }: IssueQuery): Record<string, string | number> {
  const params: Record<string, string | number> = { page: page - 1, size: PAGE_SIZE };
  if (status) params['status'] = status;
  if (priority) params['priority'] = priority;
  if (q.trim()) params['q'] = q.trim();
  if (sort !== 'new') params['sort'] = sort;
  return params;
}

/** Даже без заявок страница одна: пустая. */
export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}
