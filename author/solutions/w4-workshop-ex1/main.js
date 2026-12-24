import { createIssueApi } from './api.js';
import { issueRow } from './view.js';

const SIZE = 10;
const NEXT = { OPEN: 'IN_PROGRESS', IN_PROGRESS: 'DONE', DONE: 'OPEN' };
const api = createIssueApi();
const element = id => document.querySelector(`#${id}`);
const filters = element('filters'), list = element('issues');

let query = readAddress();
let controller, timer;

/** Адрес — внешний ввод: неизвестный статус и нечисловая страница превращаются в значения по умолчанию. */
function readAddress() {
  const params = new URLSearchParams(location.search), status = params.get('status') ?? '', page = Number(params.get('page') ?? 1);
  return { status: Object.hasOwn(NEXT, status) ? status : '', q: params.get('q') ?? '', page: Number.isInteger(page) && page > 0 ? page - 1 : 0 };
}

function address() {
  const params = new URLSearchParams();
  if (query.status) params.set('status', query.status);
  if (query.q) params.set('q', query.q);
  if (query.page > 0) params.set('page', query.page + 1);
  return params.size > 0 ? `?${params}` : location.pathname;
}

/** Единственное место, которое меняет вид страницы: каждое состояние описывает её целиком. */
function show(state) {
  const { items = [], total = 0 } = state, pages = Math.max(1, Math.ceil(total / SIZE)), ready = state.kind === 'ready';
  element('summary').textContent = { loading: 'Загружаем…', ready: `Найдено: ${total}`, error: '' }[state.kind];
  element('failure').hidden = state.kind !== 'error';
  element('failure-text').textContent = state.message ?? '';
  element('empty').hidden = !ready || total > 0;
  element('page').textContent = ready ? `Страница ${query.page + 1} из ${pages}` : '';
  element('previous').disabled = !ready || query.page === 0;
  element('next').disabled = !ready || query.page + 1 >= pages;
  list.replaceChildren(...items.map(issueRow));
}

async function load() {
  clearTimeout(timer);
  controller?.abort();
  const { signal } = controller = new AbortController();
  show({ kind: 'loading' });
  try {
    const { items, total } = await api.list({ ...query, size: SIZE }, { signal });
    if (!signal.aborted) show({ kind: 'ready', items, total });
  } catch (error) {
    if (!signal.aborted) show({ kind: 'error', message: error.message });
  }
}

function turnTo(page) {
  query = { ...query, page };
  history.pushState(null, '', address());
  load();
}

function applyFilters() {
  query = { status: filters.elements.status.value, q: filters.elements.q.value.trim(), page: 0 };
  history.replaceState(null, '', address());
  load();
}

function restore() {
  query = readAddress();
  filters.elements.status.value = query.status;
  filters.elements.q.value = query.q;
  load();
}

async function advance(row) {
  const button = row.querySelector('button'), problem = row.querySelector('.problem');
  button.disabled = true;
  problem.textContent = '';
  try {
    const issue = await api.change(row.dataset.id, { status: NEXT[row.dataset.status] });
    const fresh = issueRow(issue), focused = document.activeElement === button || document.activeElement === document.body;
    row.replaceWith(fresh);
    if (focused) fresh.querySelector('button').focus();
  } catch (error) {
    problem.textContent = `Статус не изменён: ${error.message}`;
    button.disabled = false;
  }
}

filters.addEventListener('submit', event => { event.preventDefault(); applyFilters(); });
filters.elements.status.addEventListener('change', applyFilters);
filters.elements.q.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(applyFilters, 300);
});
element('previous').addEventListener('click', () => turnTo(query.page - 1));
element('next').addEventListener('click', () => turnTo(query.page + 1));
element('retry').addEventListener('click', load);
list.addEventListener('click', event => {
  const row = event.target.closest('button')?.closest('li');
  if (row) advance(row);
});
window.addEventListener('popstate', restore);

restore();
