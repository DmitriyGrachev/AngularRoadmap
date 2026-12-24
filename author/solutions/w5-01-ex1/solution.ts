export interface Person {
  id: string;
  name: string;
}

export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface Issue {
  id: string;
  title: string;
  status: Status;
  assignee: Person | null;
  dueDate?: string;
  tags: readonly string[];
}

export function describe(issue: Issue): string {
  return `${issue.id} ${issue.title} — ${issue.assignee?.name ?? 'не назначен'}`;
}

export function titleOf(issues: readonly Issue[], id: string): string {
  return issues.find(issue => issue.id === id)?.title ?? 'Заявка не найдена';
}

export function countByStatus(issues: readonly Issue[]): Record<Status, number> {
  const counts: Record<Status, number> = { OPEN: 0, IN_PROGRESS: 0, DONE: 0 };
  for (const issue of issues) counts[issue.status] += 1;
  return counts;
}

export function daysLeft(issue: Issue, today: string): number | undefined {
  if (issue.dueDate === undefined) return undefined;
  return (Date.parse(issue.dueDate) - Date.parse(today)) / 86_400_000;
}
