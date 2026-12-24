/** Срок словами: меньше 0 — «просрочена», 0 — «сегодня», 1–3 — «скоро», больше — «есть время». */
export function dueStatus(daysLeft) {
  // TODO: верните ответ сразу, как только он известен.
}

/** Сколько заявок проходят условие test(issue). */
export function countWhere(issues, test) {
  let count = 0;
  // TODO: for…of и вызов test для каждой заявки.
  return count;
}

/** Номера страниц с нуля: 25 заявок по 10 — [0, 1, 2]. Размер по умолчанию — 10. */
export function pageNumbers(total, size) {
  const pages = [];
  // TODO: параметр по умолчанию и цикл for; pages.push(номер) добавляет элемент.
  return pages;
}

/** Склеивает непустые темы: joinTitles(', ', 'Почта', '', 'Отчёт') — 'Почта, Отчёт'. */
export function joinTitles(separator, titles) {
  // TODO: тем может быть сколько угодно; пустые пропускаются через continue.
  return titles;
}

/** Наименьший свободный номер, начиная с 1: для [1, 2, 4] — 3. */
export function firstFree(used) {
  let number = 1;
  // TODO: while; used.includes(number) отвечает, занят ли номер.
  return number;
}
