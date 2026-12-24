// Запуск из корня курса: node practice/foundations/w2-04-ex1/examples.mjs
const visits = [
  { day: 'вторник', name: 'Анна', minutes: 40 },
  { day: 'понедельник', name: 'Илья', minutes: 25 },
  { day: 'вторник', name: 'Илья', minutes: 15 },
  { day: 'понедельник', name: 'Анна', minutes: 60 },
];
const order = ['понедельник', 'вторник', 'среда'];

// Порядок задан списком, внутри дня — по имени.
const sorted = [...visits].sort((a, b) => order.indexOf(a.day) - order.indexOf(b.day) || a.name.localeCompare(b.name, 'ru'));
console.log(sorted.map(({ day, name }) => `${day}: ${name}`).join('; '));
console.log('исходный первый:', visits[0].day, visits[0].name);

// Сумма по имени: одно прохождение списка.
const totals = visits.reduce((sums, { name, minutes }) => {
  sums[name] = (sums[name] ?? 0) + minutes;
  return sums;
}, {});
console.log(totals);

// Какие дни встретились — без повторов.
console.log([...new Set(visits.map(visit => visit.day))]);

// Быстрый доступ по ключу вместо поиска в списке.
const byKey = new Map(visits.map(visit => [`${visit.day}/${visit.name}`, visit]));
console.log(byKey.get('вторник/Илья').minutes, byKey.has('среда/Анна'), byKey.size);
