import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage, selectIssues } from './select.mjs';

/** Каждый тест получает свои заявки: чужое изменение массива не должно влиять на соседний тест. */
const makeIssues = () => [
  { id: '1', title: 'Письмо не приходит', status: 'OPEN' },
  { id: '2', title: 'Кнопка молчит', status: 'DONE' },
  { id: '3', title: 'Дубли писем', status: 'OPEN' },
];
const ids = result => result.items.map(issue => issue.id);

test('пустой список даёт пустую страницу', () => {
  assert.deepEqual(selectIssues([]), { items: [], total: 0 });
});

test('без условий показывает все заявки по алфавиту', () => {
  assert.deepEqual(ids(selectIssues(makeIssues())), ['3', '2', '1']);
});

test('выбирает заданный статус', () => {
  assert.deepEqual(ids(selectIssues(makeIssues(), { status: 'OPEN' })), ['3', '1']);
  assert.deepEqual(ids(selectIssues(makeIssues(), { status: 'IN_PROGRESS' })), []);
});

test('поиск не учитывает регистр и крайние пробелы', () => {
  assert.deepEqual(ids(selectIssues(makeIssues(), { q: ' ПИС ' })), ['3', '1']);
});

test('вторая страница продолжает первую, а total считает все совпадения', () => {
  assert.deepEqual(ids(selectIssues(makeIssues(), { page: 0, size: 2 })), ['3', '2']);
  const second = selectIssues(makeIssues(), { page: 1, size: 2 });
  assert.deepEqual([ids(second), second.total], [['1'], 3]);
});

test('исходный список остаётся прежним', () => {
  const issues = makeIssues();
  selectIssues(issues);
  assert.deepEqual(issues, makeIssues());
});

test('loadPage применяет условия к загруженным заявкам', async () => {
  assert.deepEqual(ids(await loadPage(async () => makeIssues(), { status: 'DONE' })), ['2']);
});

test('отказ загрузки — ошибка с причиной, а не пустая страница', async () => {
  const cause = new Error('Нет связи');
  await assert.rejects(loadPage(async () => { throw cause; }, {}), error => error.message === 'Не удалось загрузить заявки' && error.cause === cause);
});
