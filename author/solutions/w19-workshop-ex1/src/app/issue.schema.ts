import { PRIORITIES, STATUSES } from './models';
import { count, flag, list, moment, nullable, oneOf, record, type Schema, text, type TypeOf } from './schema';

/** Заявка, какой её обещает сервер. Отсюда и проверка ответа, и тип Issue. */
export const issueSchema = record({
  id: text,
  title: text,
  description: text,
  status: oneOf(...STATUSES),
  priority: oneOf(...PRIORITIES),
  /** Время создания: '2026-10-01T09:00:00Z'. */
  createdAt: moment,
  /** Растёт с каждой записанной правкой. */
  version: count,
});
export type Issue = TypeOf<typeof issueSchema>;

/** Страница любых элементов. */
export const pageOf = <T>(item: Schema<T>) => record({ items: list(item), total: count, page: count, size: count });
export const issuePageSchema = pageOf(issueSchema);

/** Шаг работы над заявкой. minutes: null — время не оценили. */
export const stepSchema = record({ id: text, title: text, minutes: nullable(count), done: flag });
export type Step = TypeOf<typeof stepSchema>;
/** План целиком. version: null — его ещё ни разу не сохраняли. */
export const planSchema = record({ version: nullable(count), items: list(stepSchema) });
export type Plan = TypeOf<typeof planSchema>;
