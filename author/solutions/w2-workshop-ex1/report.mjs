const DAY = 24 * 60 * 60 * 1000;
const NOBODY = 'без исполнителя';

const daysBetween = (from, to) => Math.round((new Date(to) - new Date(from)) / DAY);

function countByStatus(issues) {
  const counts = { OPEN: 0, IN_PROGRESS: 0, DONE: 0 };
  for (const issue of issues) counts[issue.status] += 1;
  return counts;
}

function findOverdue(issues, today) {
  return issues
    .filter(issue => issue.status !== 'DONE' && issue.due !== null && issue.due < today)
    .map(({ id, title, due }) => ({ id, title, days: daysBetween(due, today) }))
    .sort((a, b) => b.days - a.days || a.id.localeCompare(b.id, 'ru', { numeric: true }));
}

function countWorkload(issues) {
  const counts = new Map();
  for (const { assignee, status } of issues) {
    if (status === 'DONE') continue;
    const name = assignee ?? NOBODY;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts]
    .map(([name, open]) => ({ name, open }))
    .sort((a, b) => (a.name === NOBODY) - (b.name === NOBODY) || b.open - a.open || a.name.localeCompare(b.name, 'ru'));
}

export function buildReport(issues, today) {
  return {
    today,
    total: issues.length,
    byStatus: countByStatus(issues),
    overdue: findOverdue(issues, today),
    workload: countWorkload(issues),
  };
}
