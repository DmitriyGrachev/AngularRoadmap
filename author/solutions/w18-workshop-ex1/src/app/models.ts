import type { Issue, Plan, Step } from './issue.schema';

export type { Issue, Plan, Step };

export const STATUSES = ['OPEN', 'IN_PROGRESS', 'DONE'] as const;
export type IssueStatus = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<IssueStatus, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };

/** От срочных к несрочным. */
export const PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'] as const;
export type IssuePriority = (typeof PRIORITIES)[number];
export const PRIORITY_LABELS: Record<IssuePriority, string> = { HIGH: 'Высокий', MEDIUM: 'Средний', LOW: 'Низкий' };

/** Что набирает человек. Номер, дату и статус новой заявки назначает сервер. */
export type IssueDraft = Pick<Issue, 'title' | 'description' | 'priority'>;
export type Field = keyof IssueDraft;
export const FIELDS = ['title', 'description', 'priority'] as const satisfies readonly Field[];
export const FIELD_NAMES: Record<Field, string> = { title: 'название', description: 'описание', priority: 'приоритет' };
export const draftOf = ({ title, description, priority }: IssueDraft): IssueDraft => ({ title, description, priority });
/** Что можно изменить у существующей. Поля, которых здесь нет, сервер оставит прежними. */
export type IssueChanges = Partial<IssueDraft & Pick<Issue, 'status'>>;
/** Какую именно заявку меняют: номер и версия, которую видел человек. */
export type Seen = Pick<Issue, 'id' | 'version'>;

/** Шаг в форме. id: null — сервер его ещё не видел. */
export type StepDraft = Omit<Step, 'id'> & { readonly id: string | null };
/** Что уйдёт на сервер: план и версия, которую он заменяет. */
export interface PlanDraft { readonly version: Plan['version']; readonly items: readonly StepDraft[] }

/** Одна страница списка. total — сколько найдено всего, а не на этой странице. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}
