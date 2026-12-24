// Запуск из корня курса: node practice/foundations/w2-03-ex1/examples.mjs
const issues = [
  { id: '1', title: 'Письмо', status: 'OPEN' },
  { id: '2', title: 'Кнопка', status: 'DONE' },
];

// Выбрать: элементы те же, их меньше.
console.log(issues.filter(issue => issue.status === 'OPEN'));

// Преобразовать: элементов столько же, они другие.
console.log(issues.map(issue => `${issue.id}: ${issue.title}`));

// Изменить копию одного элемента, не трогая исходные данные.
const changed = issues.map(issue => issue.id === '1' ? { ...issue, status: 'IN_PROGRESS' } : issue);
console.log(issues[0].status, changed[0].status);
console.log(changed[0] === issues[0], changed[1] === issues[1]);

// Найти один элемент; если его нет — undefined.
console.log(issues.find(issue => issue.id === '9'));
