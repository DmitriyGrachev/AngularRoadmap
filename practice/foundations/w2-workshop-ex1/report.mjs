/**
 * Считает сводку на дату today (ГГГГ-ММ-ДД):
 * { today, total, byStatus: { OPEN, IN_PROGRESS, DONE }, overdue: [{ id, title, days }], workload: [{ name, open }] }
 */
export function buildReport(issues, today) {
  // TODO: здесь только расчёты. Текст и вывод — в format.mjs.
  return { today, total: 0, byStatus: { OPEN: 0, IN_PROGRESS: 0, DONE: 0 }, overdue: [], workload: [] };
}
