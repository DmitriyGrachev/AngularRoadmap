const STATUSES = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };
const ACTIONS = { OPEN: 'Взять в работу', IN_PROGRESS: 'Закрыть', DONE: 'Открыть снова' };

function element(tag, text, className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

export function issueRow({ id, title, status }) {
  const row = document.createElement('li'), button = element('button', ACTIONS[status]);
  row.dataset.id = id;
  row.dataset.status = status;
  button.type = 'button';
  row.append(element('h2', title), element('p', `${id} · ${STATUSES[status]}`), element('p', '', 'problem'), button);
  return row;
}
