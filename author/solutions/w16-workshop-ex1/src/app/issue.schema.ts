import { PRIORITIES, STATUSES } from './models';
import { count, list, moment, oneOf, record, type Schema, text, type TypeOf } from './schema';

/** Заявка, какой её обещает сервер. Отсюда и проверка ответа, и тип Issue. */
export const issueSchema = record({
  id: text,
  title: text,
  description: text,
  status: oneOf(...STATUSES),
  priority: oneOf(...PRIORITIES),
  /** Время создания: '2026-10-01T09:00:00Z'. */
  createdAt: moment,
});
export type Issue = TypeOf<typeof issueSchema>;

/** Страница любых элементов. */
export const pageOf = <T>(item: Schema<T>) => record({ items: list(item), total: count, page: count, size: count });
export const issuePageSchema = pageOf(issueSchema);
