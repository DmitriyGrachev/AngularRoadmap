// Готовый файл: заявки и их загрузка.
export interface Issue {
  id: string;
  title: string;
  description: string;
  comments: readonly string[];
}

export const ISSUES: readonly Issue[] = [
  { id: 'ISS-001', title: 'Не приходит письмо', description: 'Письмо о смене пароля не доходит на почту.', comments: ['Проверили адрес', 'Письмо в спаме'] },
  { id: 'ISS-002', title: 'Обновить справку', description: 'В справке старые снимки экрана.', comments: [] },
  { id: 'ISS-003', title: 'Долго открывается отчёт', description: 'Отчёт за год открывается минуту.', comments: ['Нужен индекс'] },
];

/** Заявка приходит не сразу, как с сервера. Неизвестная — undefined. */
export async function findIssue(id: string | null): Promise<Issue | undefined> {
  await new Promise(done => setTimeout(done, 250));
  return ISSUES.find(issue => issue.id === id);
}
