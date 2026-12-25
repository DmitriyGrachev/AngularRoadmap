// Готовый файл: разобранный пример. Три способа сохранить правки, пришедшие подряд.
import { concatMap, groupBy, mergeMap, type Observable, type OperatorFunction } from 'rxjs';

export interface Edit { readonly id: string; readonly text: string }
type Save = (edit: Edit) => Observable<unknown>;

/** Одна очередь: порядок верен, но чужие правки ждут друг друга. */
export const together = (save: Save): OperatorFunction<Edit, unknown> => concatMap(save);

/** Без очереди: быстро, но ответы и записи одной заявки обгоняют друг друга. */
export const atOnce = (save: Save): OperatorFunction<Edit, unknown> => mergeMap(save);

/** Своя очередь у каждой заявки. */
export const perIssue = (save: Save): OperatorFunction<Edit, unknown> => edits$ => edits$.pipe(
  groupBy(edit => edit.id),
  mergeMap(one$ => one$.pipe(concatMap(save))),
);
