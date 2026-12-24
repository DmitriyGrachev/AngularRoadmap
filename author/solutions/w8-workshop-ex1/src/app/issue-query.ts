import { type Issue, type IssuePriority, type IssueStatus, PRIORITIES } from './models';

export type IssueSort = 'new' | 'title' | 'priority';

/** Что показать в списке. Собирается из адреса, все значения уже проверены. */
export interface IssueQuery {
  status: IssueStatus | null;
  priority: IssuePriority | null;
  q: string;
  sort: IssueSort;
}

const newestFirst = (a: Issue, b: Issue) => b.createdAt.localeCompare(a.createdAt);
const orders: Record<IssueSort, (a: Issue, b: Issue) => number> = {
  new: newestFirst,
  title: (a, b) => a.title.localeCompare(b.title, 'ru') || newestFirst(a, b),
  priority: (a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || newestFirst(a, b),
};

/** Отбор и порядок. Чистая функция: исходный массив остаётся прежним. */
export function selectIssues(issues: readonly Issue[], query: IssueQuery): Issue[] {
  const text = query.q.trim().toLowerCase();
  return issues
    .filter(issue => !query.status || issue.status === query.status)
    .filter(issue => !query.priority || issue.priority === query.priority)
    .filter(issue => !text || `${issue.id} ${issue.title}`.toLowerCase().includes(text))
    .sort(orders[query.sort]);
}
