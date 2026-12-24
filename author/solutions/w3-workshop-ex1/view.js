const STATUSES = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };
const ACTIONS = { OPEN: 'Взять в работу', IN_PROGRESS: 'Закрыть', DONE: 'Открыть снова' };
const PRIORITIES = { HIGH: 'высокая', MEDIUM: 'средняя', LOW: 'низкая' };

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

export function issueRow({ id, title, status, priority }) {
  const row = element('li', ''), button = element('button', ACTIONS[status]);
  row.className = `issue ${status.toLowerCase()}`;
  row.dataset.id = id;
  button.type = 'button';
  row.append(element('h3', title), element('p', `${STATUSES[status]} · срочность ${PRIORITIES[priority]}`), button);
  return row;
}
