import { count, list, moment, oneOf, record, type Schema, text, type TypeOf } from './schema';

export const issueSchema = record({
  id: text,
  title: text,
  description: text,
  status: oneOf('OPEN', 'IN_PROGRESS', 'DONE'),
  priority: oneOf('LOW', 'MEDIUM', 'HIGH'),
  createdAt: moment,
});
export type Issue = TypeOf<typeof issueSchema>;

/** Страница любых элементов. */
export const pageOf = <T>(item: Schema<T>) => record({ items: list(item), total: count, page: count, size: count });
export const issuePageSchema = pageOf(issueSchema);
export type IssuePage = TypeOf<typeof issuePageSchema>;
