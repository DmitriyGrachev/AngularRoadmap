import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IssueList } from './issue-list.ts';
import type { Issue, Page } from './model.ts';

const makeIssue = (id: string, change: Partial<Issue> = {}): Issue =>
  ({ id, title: `Заявка ${id}`, description: '', status: 'OPEN', priority: 'LOW', createdAt: '2026-10-01T09:00:00Z', ...change });

/** API, где каждый ответ отпускает сам тест. */
function makeApi() {
  const answers: { resolve(page: Page<Issue>): void; reject(error: Error): void }[] = [];
  return {
    answers,
    list: () => new Promise<Page<Issue>>((resolve, reject) => { answers.push({ resolve, reject }); }),
    change: async (id: string, patch: Partial<Issue>) => makeIssue(id, patch),
  };
}

test('загрузка проходит через loading к ready', async () => {
  const api = makeApi(), list = new IssueList(api), kinds: string[] = [];
  list.subscribe(state => { kinds.push(state.kind); });
  const done = list.load({});
  api.answers[0].resolve({ items: [makeIssue('1')], total: 1 });
  await done;
  assert.deepEqual(kinds, ['loading', 'ready']);
  assert.deepEqual(list.state, { kind: 'ready', issues: [makeIssue('1')], total: 1 });
});

test('отказ становится состоянием failed, а не исключением', async () => {
  const api = makeApi(), list = new IssueList(api), done = list.load({});
  api.answers[0].reject(new Error('Нет связи'));
  await done;
  assert.deepEqual(list.state, { kind: 'failed', message: 'Нет связи' });
});

test('опоздавший ответ не затирает новый', async () => {
  const api = makeApi(), list = new IssueList(api), first = list.load({ q: 'старый' }), second = list.load({ q: 'новый' });
  api.answers[1].resolve({ items: [makeIssue('2')], total: 1 });
  await second;
  api.answers[0].resolve({ items: [makeIssue('1')], total: 1 });
  await first;
  assert.deepEqual(list.state, { kind: 'ready', issues: [makeIssue('2')], total: 1 });
});

test('смена статуса заменяет одну заявку ответом сервера', async () => {
  const api = makeApi(), list = new IssueList(api), done = list.load({});
  api.answers[0].resolve({ items: [makeIssue('1'), makeIssue('2')], total: 2 });
  await done;
  await list.advance('2');
  assert.deepEqual(list.state, { kind: 'ready', issues: [makeIssue('1'), makeIssue('2', { status: 'IN_PROGRESS' })], total: 2 });
});
