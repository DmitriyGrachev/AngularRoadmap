/** Страница заявок: статус, поиск по теме, порядок по алфавиту. Договор — в README.md. */
export function selectIssues(issues, { status = 'ALL', q = '', page = 0, size = 10 } = {}) {
  if (size < 1) throw new RangeError('Размер страницы должен быть больше нуля');
  const text = q.trim().toLowerCase();
  const matches = issues
    .filter(issue => (status === 'ALL' || issue.status === status) && issue.title.toLowerCase().includes(text))
    .sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  const items = matches.slice(page * size, page * size + size);
  return { items, total: matches.length };
}

/** Загружает все заявки и возвращает нужную страницу. */
export async function loadPage(loadAll, query) {
  let issues;
  try {
    issues = await loadAll();
  } catch (error) {
    throw new Error('Не удалось загрузить заявки', { cause: error });
  }
  return selectIssues(issues, query);
}
