// Шаг 5. Ваши тесты. Импортируйте только ./issue-list.ts и типы из ./model.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IssueList } from './issue-list.ts';

test('до загрузки состояние idle', () => {
  const api = { list: async () => ({ items: [], total: 0 }), change: async () => { throw new Error('не вызывается'); } };
  assert.deepEqual(new IssueList(api).state, { kind: 'idle' });
});

// TODO: удачная загрузка, отказ, опоздавший ответ, смена статуса
