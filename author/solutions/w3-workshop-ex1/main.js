import { initialIssues } from './data.js';
import { IssueStore } from './store.js';
import { issueRow } from './view.js';

const PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'];
const STATUSES = ['ALL', 'OPEN', 'IN_PROGRESS', 'DONE'];
const store = new IssueStore('w3-issues', initialIssues);
const newIssue = document.querySelector('#new-issue');
const error = document.querySelector('#error');
const filters = document.querySelector('#filters');
const list = document.querySelector('#issues');

function restoreFilters() {
  const params = new URLSearchParams(location.search), status = params.get('status');
  filters.elements.status.value = STATUSES.includes(status) ? status : 'ALL';
  filters.elements.q.value = params.get('q') ?? '';
}

function saveFilters() {
  const params = new URLSearchParams(), { status, q } = filters.elements;
  if (status.value !== 'ALL') params.set('status', status.value);
  if (q.value.trim() !== '') params.set('q', q.value.trim());
  history.replaceState(null, '', params.size > 0 ? `?${params}` : location.pathname);
}

function render() {
  const status = filters.elements.status.value, query = filters.elements.q.value.trim().toLowerCase(), all = store.issues;
  const visible = all
    .filter(issue => (status === 'ALL' || issue.status === status) && issue.title.toLowerCase().includes(query))
    .sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));
  list.replaceChildren(...visible.map(issueRow));
  document.querySelector('#summary').textContent = `Показано ${visible.length} из ${all.length}`;
  document.querySelector('#empty').hidden = visible.length > 0;
}

newIssue.addEventListener('submit', event => {
  event.preventDefault();
  const { title, priority } = newIssue.elements;
  try {
    store.add({ title: title.value, priority: priority.value });
    newIssue.reset();
    error.textContent = '';
  } catch (problem) {
    error.textContent = problem.message;
  }
  title.focus();
});

list.addEventListener('click', event => {
  const row = event.target.closest('button')?.closest('li');
  if (!row) return;
  store.advance(row.dataset.id);
  // Кнопку заменили новой: возвращаем фокус в ту же строку, если она осталась видимой.
  list.querySelector(`[data-id="${row.dataset.id}"] button`)?.focus();
});

filters.addEventListener('input', () => { saveFilters(); render(); });
filters.addEventListener('submit', event => event.preventDefault());

store.subscribe(render);
restoreFilters();
render();
