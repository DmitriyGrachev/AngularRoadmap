// Готовый файл: заявки для доски.
export type IssueStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface Issue {
  id: string;
  title: string;
  status: IssueStatus;
  assignee: string | null;
}

export const STATUSES: readonly IssueStatus[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
export const STATUS_LABELS: Record<IssueStatus, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };

export const ISSUES: readonly Issue[] = [
  { id: 'ISS-001', title: 'Не открывается отчёт за квартал', status: 'OPEN', assignee: 'Ольга Климова' },
  { id: 'ISS-002', title: 'Письма уходят дважды', status: 'IN_PROGRESS', assignee: 'Иван Серов' },
  { id: 'ISS-003', title: 'Фильтр забывает выбор после возвращения на страницу', status: 'OPEN', assignee: null },
  { id: 'ISS-004', title: 'Опечатка в шапке', status: 'DONE', assignee: 'Ольга Климова' },
  { id: 'ISS-005', title: 'Экспорт в CSV теряет кириллицу', status: 'IN_PROGRESS', assignee: null },
  { id: 'ISS-006', title: 'Принтер на втором этаже не печатает', status: 'OPEN', assignee: 'Иван Серов' },
];
