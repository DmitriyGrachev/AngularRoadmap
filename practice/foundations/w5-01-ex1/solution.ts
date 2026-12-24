export interface Person {
  id: string;
  name: string;
}

// TODO: статусов только три: OPEN, IN_PROGRESS, DONE.
export type Status = string;

// TODO: опишите поля по таблице из README.
export interface Issue {
  id: string;
}

// Дальше — код на JavaScript. Добавьте типы параметров и результатов.
// Компилятор покажет в нём пять настоящих ошибок: исправьте их, а не типы.

/** 'ISS-1 Не приходит письмо — Анна'. Без исполнителя: 'ISS-1 Не приходит письмо — не назначен'. */
export function describe(issue) {
  return `${issue.id} ${issue.titel} — ${issue.assignee.name}`;
}

/** Тема заявки или 'Заявка не найдена'. */
export function titleOf(issues, id) {
  return issues.find(issue => issue.id === id).title;
}

/** Сколько заявок в каждом статусе: { OPEN: 2, IN_PROGRESS: 0, DONE: 1 }. */
export function countByStatus(issues) {
  const counts = {};
  for (const issue of issues) counts[issue.status] += 1;
  return counts;
}

/** Сколько дней до срока. Даты записаны как '2026-12-31'. Без срока — undefined. */
export function daysLeft(issue, today) {
  return (issue.dueDate - today) / 86_400_000;
}
