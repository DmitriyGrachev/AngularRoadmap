/** Превращает сводку и ошибки разбора в текст отчёта. Образец — в README.md. */
export function formatReport(report, errors = []) {
  // TODO: соберите массив строк и соедините его через join('\n').
  return `Отчёт на ${report.today}`;
}
