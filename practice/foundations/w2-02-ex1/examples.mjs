// Запуск из корня курса: node practice/foundations/w2-02-ex1/examples.mjs
const issues = [
  { id: 'ISS-1', minutes: 30, status: 'OPEN' },
  { id: 'ISS-2', minutes: 95, status: 'DONE' },
  { id: 'ISS-3', minutes: 150, status: 'OPEN' },
];

// Ранний возврат: каждая строка отвечает на один вопрос, вложенности нет.
function duration(minutes) {
  if (minutes < 60) return `${minutes} мин`;
  const hours = Math.trunc(minutes / 60), rest = minutes % 60;
  return rest === 0 ? `${hours} ч` : `${hours} ч ${rest} мин`;
}

for (const issue of issues) console.log(issue.id, duration(issue.minutes));

// Остановиться, как только ответ найден.
function firstLong(list, limit = 60) {
  for (const issue of list) if (issue.minutes > limit) return issue.id;
  return null;
}
console.log(firstLong(issues), firstLong(issues, 120), firstLong(issues, 500));

// Условие приходит снаружи: функция — обычное значение.
function sumMinutes(list, test) {
  let total = 0;
  for (const issue of list) {
    if (!test(issue)) continue;
    total += issue.minutes;
  }
  return total;
}
console.log(sumMinutes(issues, issue => issue.status === 'OPEN'));
