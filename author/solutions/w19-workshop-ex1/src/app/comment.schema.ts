import { count, list, moment, record, text, type TypeOf } from './schema';

/** Комментарий. Просто Comment нельзя: это имя занято в браузере узлом <!-- … -->. */
export const commentSchema = record({
  id: count,
  author: record({ login: text, name: text }),
  text,
  createdAt: moment,
});
export type IssueComment = TypeOf<typeof commentSchema>;

export const commentsSchema = record({ items: list(commentSchema) });
/** Столько знаков принимает сервер. */
export const LONGEST = 1000;
