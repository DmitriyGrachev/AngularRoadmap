import type { Issue, IssuePriority, IssueStatus } from './models';

export type IssueSort = 'new' | 'title' | 'priority';

/** Что показать в списке. Собирается из адреса, все значения уже проверены. */
export interface IssueQuery {
  status: IssueStatus | null;
  priority: IssuePriority | null;
  q: string;
  sort: IssueSort;
}

/** Отбор и порядок. Чистая функция: исходный массив остаётся прежним. */
export function selectIssues(issues: readonly Issue[], query: IssueQuery): Issue[] {
  return [...issues]; // TODO
}
