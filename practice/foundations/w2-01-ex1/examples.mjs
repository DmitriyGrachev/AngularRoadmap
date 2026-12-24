// Запуск из корня курса: node practice/foundations/w2-01-ex1/examples.mjs
const fromInput = '7';
const fromApi = { id: 12, title: 'Не приходит письмо', comments: 0, assignee: null };

console.log(typeof fromInput, typeof fromApi.id, typeof fromApi.assignee, typeof fromApi.due);

// Строка из поля и число из ответа: + склеивает, поэтому сначала преобразование.
console.log(fromInput + 1, Number(fromInput) + 1);

// 0 комментариев — настоящее значение, а не отсутствие.
console.log(fromApi.comments || 'нет данных');
console.log(fromApi.comments ?? 'нет данных');

// Безопасное чтение: у заявки нет исполнителя.
console.log(fromApi.assignee?.name ?? 'без исполнителя');

// id из адреса страницы — всегда строка.
const idFromUrl = '12';
console.log(idFromUrl === fromApi.id, idFromUrl === String(fromApi.id));
