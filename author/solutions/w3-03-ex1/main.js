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

function readPinned() {
  try {
    const value = JSON.parse(localStorage.getItem(PINNED));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function readStatus() {
  const value = new URLSearchParams(location.search).get('status');
  return STATUSES.includes(value) ? value : 'ALL';
}

function actionButton(action, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.action = action;
  button.textContent = label;
  return button;
}

function row(issue) {
  const element = document.createElement('li'), title = document.createElement('span');
  const isPinned = pinned.includes(issue.id);
  element.dataset.id = issue.id;
  element.classList.toggle('pinned', isPinned);
  title.textContent = issue.title;
  element.append(title, ' ', actionButton('pin', isPinned ? 'Открепить' : 'Закрепить'));
  if (issue.status !== 'DONE') element.append(' ', actionButton('close', 'Закрыть'));
  return element;
}

function render() {
  const visible = issues
    .filter(issue => status === 'ALL' || issue.status === status)
    .sort((a, b) => pinned.includes(b.id) - pinned.includes(a.id));
  statusSelect.value = status;
  list.replaceChildren(...visible.map(row));
  empty.hidden = visible.length > 0;
}

function togglePin(id) {
  pinned = pinned.includes(id) ? pinned.filter(other => other !== id) : [...pinned, id];
  localStorage.setItem(PINNED, JSON.stringify(pinned));
}

list.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { id } = button.closest('li').dataset;
  if (button.dataset.action === 'pin') togglePin(id);
  else issues = issues.map(issue => issue.id === id ? { ...issue, status: 'DONE' } : issue);
  render();
});

statusSelect.addEventListener('change', () => {
  status = statusSelect.value;
  history.pushState(null, '', status === 'ALL' ? location.pathname : `?${new URLSearchParams({ status })}`);
  render();
});

window.addEventListener('popstate', () => {
  status = readStatus();
  render();
});

render();
