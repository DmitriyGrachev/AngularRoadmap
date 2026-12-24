const PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'];

export function sortByPriority(issues) {
  return [...issues].sort((a, b) =>
    PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || a.title.localeCompare(b.title, 'ru'));
}

export function groupByStatus(issues) {
  const groups = { OPEN: [], IN_PROGRESS: [], DONE: [] };
  for (const issue of issues) groups[issue.status].push(issue);
  return groups;
}

export function indexById(issues) {
  return new Map(issues.map(issue => [issue.id, issue]));
}

export function assignees(issues) {
  const names = issues.map(issue => issue.assignee).filter(name => name);
  return [...new Set(names)].sort((a, b) => a.localeCompare(b, 'ru'));
}

export function workload(issues) {
  const counts = new Map();
  for (const { assignee, status } of issues) {
    if (!assignee || status === 'DONE') continue;
    counts.set(assignee, (counts.get(assignee) ?? 0) + 1);
  }
  return [...counts]
    .map(([name, open]) => ({ name, open }))
    .sort((a, b) => b.open - a.open || a.name.localeCompare(b.name, 'ru'));
}

export function cardLine({ id, title, assignee }) {
  return [id, title, assignee ?? 'без исполнителя'].join(' · ');
}
