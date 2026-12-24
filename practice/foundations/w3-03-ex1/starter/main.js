const PINNED = 'pinned-issues';
const STATUSES = ['ALL', 'OPEN', 'DONE'];
let issues = [
  { id: '1', title: 'Не приходит письмо', status: 'OPEN' },
  { id: '2', title: 'Скидка <img src="x" onerror="alert(1)"> не считается', status: 'OPEN' },
  { id: '3', title: 'Сменить логотип', status: 'DONE' },
  { id: '4', title: 'Долгий вход', status: 'OPEN' },
];

const list = document.querySelector('#issues');
const statusSelect = document.querySelector('#status');
const empty = document.querySelector('#empty');

let pinned = readPinned();
let status = readStatus();

/** Массив закреплённых id из localStorage. Повреждённые данные не ломают страницу. */
function readPinned() {
  // TODO
  return [];
}

/** Статус из адреса ?status=DONE; без него или с неизвестным значением — ALL. */
function readStatus() {
  // TODO
  return 'ALL';
}

/** Элемент li для одной заявки. */
function row(issue) {
  const element = document.createElement('li');
  // TODO: тема попадает на страницу как разметка. Соберите элемент без innerHTML.
  element.innerHTML = `${issue.title} <button type="button">Закрыть</button>`;
  return element;
}

function render() {
  // TODO: фильтр, порядок (закреплённые первыми), пустое состояние.
  list.replaceChildren(...issues.map(row));
  // TODO: замените обработчики на каждой кнопке одним — на списке.
  for (const button of list.querySelectorAll('button')) button.addEventListener('click', () => {});
}

// TODO: клик по списку, выбор статуса с изменением адреса, кнопка «Назад».

render();
