const DAY_FORMS = { one: 'день', few: 'дня', many: 'дней' };
const rules = new Intl.PluralRules('ru');

const formatDate = iso => iso.split('-').reverse().join('.');
const days = count => `${count} ${DAY_FORMS[rules.select(count)]}`;
const widest = texts => Math.max(...texts.map(text => text.length));

/** Раздел без строк не печатается вовсе. */
function section(title, rows) {
  return rows.length === 0 ? [] : ['', title, ...rows.map(row => `  ${row}`)];
}

export function formatReport(report, errors = []) {
  const { byStatus, overdue, workload } = report;
  const idWidth = widest(overdue.map(item => item.id)), nameWidth = widest(workload.map(item => item.name));
  return [
    `Отчёт на ${formatDate(report.today)}`,
    `Всего заявок: ${report.total}`,
    `Открыто ${byStatus.OPEN} · В работе ${byStatus.IN_PROGRESS} · Закрыто ${byStatus.DONE}`,
    ...section('Просрочено:', overdue.map(item => `${item.id.padEnd(idWidth)}  ${item.title} — на ${days(item.days)}`)),
    ...section('Загрузка:', workload.map(item => `${item.name.padEnd(nameWidth)}  ${'█'.repeat(item.open)} ${item.open}`)),
    ...section('Ошибки в данных:', errors.map(item => `Строка ${item.line}: ${item.reason}`)),
  ].join('\n');
}
