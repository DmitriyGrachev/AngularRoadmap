// Запуск из корня курса: node --test practice/foundations/w4-04-ex1/select.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectIssues } from './select.mjs';

/** Каждый тест получает свои заявки: чужое изменение массива не должно влиять на соседний тест. */
const makeIssues = () => [
  { id: '1', title: 'Письмо не приходит', status: 'OPEN' },
  { id: '2', title: 'Кнопка молчит', status: 'DONE' },
  { id: '3', title: 'Дубли писем', status: 'OPEN' },
];

test('пустой список даёт пустую страницу', () => {
  assert.deepEqual(selectIssues([]), { items: [], total: 0 });
});

// TODO: статус, поиск, порядок, общее число, вторая страница, неизменность входа, loadPage и её отказ.
