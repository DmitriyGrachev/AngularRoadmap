// The twin with `spring: true` against the finished Spring server. The server is Maven's work, so its jar is given from outside:
// SPRING_JAR=…/tracker.jar node --test tools/spring-api.test.mjs. Without it the test is skipped.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { createModel } from './lesson-targets/server.mjs';

const jar = process.env.SPRING_JAR, port = 8083, origin = `http://127.0.0.1:${port}`;

/** Cookies and the token header, as the browser with Angular keeps them. */
function visitor() {
  const cookies = {};
  return async (method, path, body, headers = {}) => {
    const answer = await fetch(origin + path, {
      method, redirect: 'manual', body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      headers: { cookie: Object.entries(cookies).map(([name, value]) => `${name}=${value}`).join('; '), ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(method !== 'GET' && cookies['XSRF-TOKEN'] ? { 'x-xsrf-token': cookies['XSRF-TOKEN'] } : {}), ...headers },
    });
    for (const line of answer.headers.getSetCookie()) { const [, name, value] = /^([^=]+)=([^;]*)/.exec(line); if (value) cookies[name] = value; else delete cookies[name]; }
    const text = await answer.text(); return { status: answer.status, body: text ? JSON.parse(text) : null, id: answer.headers.get('x-request-id') };
  };
}
function twin() {
  const model = createModel(undefined, undefined, { spring: true, secured: true }), jarOf = {};
  return async (method, path, body, headers = {}) => {
    const url = new URL(path, origin);
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
    const answer = model.respond({ method, path: url.pathname, query: Object.fromEntries(url.searchParams), body, session: jarOf.session, csrf: jarOf.csrf, headers: { ...(method !== 'GET' && jarOf.csrf ? { 'x-xsrf-token': jarOf.csrf } : {}), ...headers } });
    for (const name of ['session', 'csrf']) if (name in answer) jarOf[name] = answer[name];
    return { status: answer.status, body: answer.body ?? null, id: answer.headers['x-request-id'] };
  };
}
/** What may differ: the moment of creation. Spring leaves out of its own refusals more than the contract promises. */
function plain({ status, body }) {
  const known = body?.type?.startsWith('urn:tracker:'), value = status >= 400 ? known ? { type: body.type, status: body.status, detail: body.detail, errors: body.errors?.toSorted((a, b) => a.field.localeCompare(b.field)), current: body.current } : { type: body?.type ?? 'about:blank' } : body;
  return JSON.parse(JSON.stringify({ status, value }, (key, inner) => key === 'createdAt' ? Date.parse(inner) > Date.parse('2026-12-01') ? 'теперь' : Date.parse(inner) : inner));
}

test('the twin answers like the Spring server', { skip: !jar && 'нужен SPRING_JAR' }, async () => {
  const app = spawn('java', ['-jar', jar, `--server.port=${port}`], { stdio: 'ignore' });
  try {
    for (let left = 200; ; left--) { try { await fetch(`${origin}/api/session`); break; } catch (error) { if (!left || app.exitCode !== null) throw error; await new Promise(done => setTimeout(done, 150)); } }
    const real = visitor(), copy = twin(), step = (id, title, minutes = null, done = false) => ({ id, title, minutes, done });
    const steps = '/api/issues/ISS-032/steps', empty = '/api/issues/ISS-001/steps', issue = '/api/issues/ISS-032', comments = `${issue}/comments`, spoken = '/api/issues/ISS-004/comments';
    const requests = [
      ['GET', '/api/issues'], ['GET', '/api/session'], ['POST', '/api/session', { login: 'ivan', password: 'нет' }], ['POST', '/api/session', { login: 'ivan', password: 'ivan123' }], ['GET', '/api/session'],
      ['GET', '/api/issues?size=100'], ['GET', '/api/issues?status=OPEN&sort=title&size=5'], ['GET', '/api/issues?status=NOPE'], ['GET', '/api/issues?page=x&size=0&sort=up'], ['GET', issue], ['GET', '/api/issues/ISS-777'], ['GET', '/api/nothing'], ['GET', '/api/summary'],
      ['DELETE', issue], ['DELETE', issue, undefined, { 'x-xsrf-token': 'чужая'.length.toString() }], ['PATCH', issue, { title: 'Без метки' }, { 'x-xsrf-token': 'x' }],
      ['PATCH', issue, { title: 'Без версии' }], ['PATCH', issue, { title: 'ab' }], ['PATCH', issue, { title: 'Верная правка', version: 0 }], ['PATCH', issue, { title: 'Опоздали', version: 0 }], ['PATCH', issue, { title: 'Верная правка', version: 1 }], ['PATCH', issue, { status: 'DONE', title: null, version: 1 }], ['PATCH', issue, { status: 'NOPE', version: 2 }],
      ['PATCH', '/api/issues/ISS-003', { title: 'Верная правка', version: 0 }], ['PATCH', '/api/issues/ISS-003', { title: 'Верная правка', version: 7 }], ['PATCH', issue, { priority: 'LOW', version: 'два' }], ['GET', issue], ['PATCH', '/api/issues/ISS-777', { version: 0 }], ['PATCH', issue, '{'],
      ['POST', '/api/issues', { title: 'ab' }], ['POST', '/api/issues', { title: 'Новая', priority: 'NOPE' }], ['POST', '/api/issues', { title: 'Новая', priority: 'LOW' }, { 'idempotency-key': 'k-1' }], ['POST', '/api/issues', { title: 'Новая', priority: 'LOW' }, { 'idempotency-key': 'k-1' }], ['POST', '/api/issues', { title: 'новая', priority: 'LOW' }, { 'idempotency-key': 'k-2' }], ['GET', '/api/issues?size=2'],
      ['GET', steps], ['GET', empty], ['GET', '/api/issues/ISS-777/steps'], ['PUT', steps, { version: 0, items: [step('s-1', 'Первый', 5), step('s-3', 'Третий', 240)] }], ['PUT', steps, { version: 0, items: [step(null, 'Опоздали')] }], ['PUT', steps, { version: 1, items: [step('s-1', 'Первый', 5), step('s-3', 'Третий', 240)] }],
      ['GET', steps], ['PUT', steps, { version: 2, items: [step('s-2', 'Удалённый'), step(null, 'Новый')] }], ['PUT', steps, { version: 2, items: [step(null, '', 0), step(null, 'Долго', 481)] }], ['PUT', steps, { version: 2 }], ['PUT', steps, { version: 2, items: [] }], ['PUT', steps, { version: 3, items: [step(null, 'Снова')] }],
      ['PUT', empty, { items: [step(null, 'Первый план')] }], ['PUT', empty, { version: null, items: [step(null, 'Второй')] }], ['PUT', empty, { version: 0, items: Array.from({ length: 31 }, () => step(null, 'Много')) }], ['GET', empty], ['GET', issue],
      ['GET', comments], ['GET', '/api/issues/ISS-777/comments'], ['POST', '/api/issues/ISS-777/comments', { text: 'Есть кто?' }], ['POST', '/api/issues/ISS-777/comments', { text: '' }], ['POST', comments, { text: ' ' }], ['POST', comments, {}], ['POST', comments, { text: 'я'.repeat(1001) }], ['POST', comments, '{'],
      ['POST', comments, { text: '  Вижу то же.\nВторой день. ', author: { login: 'olga', name: 'Ольга Климова' } }, { 'idempotency-key': 'c-1' }], ['POST', comments, { text: 'Вижу то же.' }, { 'idempotency-key': 'c-1' }], ['POST', comments, { text: 'Без ключа' }], ['POST', comments, { text: 'Без ключа' }], ['POST', spoken, { text: 'О другой заявке' }], ['GET', comments], ['GET', issue],
      ['DELETE', `${spoken}/1`], ['DELETE', `${comments}/2`], ['DELETE', `${comments}/2`], ['GET', comments], ['PUT', comments, { text: 'x' }], ['PATCH', `${comments}/1`, { text: 'x' }],
      ['POST', '/api/session', { login: 'olga', password: 'olga123' }], ['POST', comments, { text: 'От Ольги' }], ['DELETE', `${comments}/1`], ['GET', comments], ['DELETE', '/api/issues/ISS-004'], ['GET', spoken], ['POST', '/api/session', { login: 'ivan', password: 'ivan123' }], ['DELETE', `${comments}/5`], ['GET', comments], ['GET', '/api/issues/ISS-004'], ['DELETE', '/api/session'], ['GET', '/api/summary'], ['DELETE', '/api/issues/ISS-005'],
    ];
    const differences = [];
    for (const [method, path, body, headers] of requests) {
      const [expected, actual] = [await real(method, path, body, headers), await copy(method, path, body, headers)];
      try { assert.deepEqual(plain(actual), plain(expected)); } catch (error) { differences.push(`${method} ${path} ${JSON.stringify(body)}\n${error.message}`); }
      assert.ok(expected.id && actual.id, `${method} ${path}: нет X-Request-Id`);
    }
    assert.equal(differences.length, 0, differences.join('\n\n'));
  } finally { app.kill(); await new Promise(done => app.once('exit', done)); }
});
