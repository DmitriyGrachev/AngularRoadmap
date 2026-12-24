// Запуск из корня курса: node practice/foundations/w2-05-ex1/examples.mjs
const price = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' });
const day = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeZone: 'UTC' });

// Разбор короткой записи «90 мин», «2 ч».
function toMinutes(text) {
  const match = /^(\d+)\s*(мин|ч)$/.exec(text.trim());
  if (!match) throw new Error(`Не удалось прочитать длительность «${text}»`);
  const [, amount, unit] = match;
  return unit === 'ч' ? Number(amount) * 60 : Number(amount);
}

for (const text of ['90 мин', '2 ч', 'скоро']) {
  try {
    console.log(text, '→', toMinutes(text));
  } catch (error) {
    console.log('ошибка:', error.message);
  }
}

console.log(price.format(1234.5).replace(/\s/g, ' '));
console.log(day.format(new Date('2026-10-05')));

// JSON хранит не всё: Date стал строкой, undefined исчез.
const issue = { id: 'ISS-1', created: new Date('2026-10-05T09:30:00Z'), assignee: undefined, comment: null };
const text = JSON.stringify(issue);
console.log(text);
console.log(typeof JSON.parse(text).created);
