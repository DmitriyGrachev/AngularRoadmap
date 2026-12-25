// The tracker without Java that the browser checks use. Needs a browser for Playwright: npx playwright install chromium
import assert from 'node:assert/strict';
import { join } from 'node:path';
import test from 'node:test';
import { readyPages } from './browser/bundle.mjs';
import { runSpec } from './browser/playwright.mjs';
import { trackerServer } from './browser/tracker-server.mjs';

const root = join(import.meta.dirname, '..'), pages = await readyPages({ source: join(root, 'author/solutions/w18-workshop-ex1') });

test('the server keeps people apart, checks the token and tells everybody about a change', async t => {
  const { url, close } = await trackerServer({ pages });
  t.after(close);
  const visitor = () => { const jar = new Map(); return async (method, path, body) => {
    const answer = await fetch(url + path, { method, redirect: 'manual', headers: { cookie: [...jar].map(pair => pair.join('=')).join('; '), 'x-xsrf-token': jar.get('XSRF-TOKEN') ?? '', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
    for (const line of answer.headers.getSetCookie()) { const [, name, value] = /^([^=]+)=([^;]*)/.exec(line); jar.set(name, value); }
    return answer;
  }; };
  const olga = visitor(), ivan = visitor(), stranger = visitor();
  assert.equal((await olga('GET', '/api/session')).status, 401);
  assert.equal((await olga('POST', '/api/session', { login: 'olga', password: 'olga123' })).status, 200);
  await ivan('GET', '/api/session'); assert.equal((await ivan('POST', '/api/session', { login: 'ivan', password: 'ivan123' })).status, 200);
  assert.deepEqual([(await (await olga('GET', '/api/session')).json()).login, (await (await ivan('GET', '/api/session')).json()).login, (await stranger('GET', '/api/issues')).status], ['olga', 'ivan', 401]);
  assert.equal((await stranger('GET', '/api/events')).status, 401);

  const events = (await olga('GET', '/api/events')).body.pipeThrough(new TextDecoderStream()).getReader(); await events.read();
  const saved = await ivan('PATCH', '/api/issues/ISS-032', { status: 'DONE', version: 0 }); assert.equal(saved.status, 200);
  assert.match((await events.read()).value, /event: issue\ndata: \{"kind":"changed","id":"ISS-032"\}/);
  assert.equal((await fetch(`${url}/api/issues/ISS-032`, { method: 'DELETE' })).status, 403, 'no token, no writing');

  await stranger('POST', '/panel/expire'); assert.equal((await olga('GET', '/api/summary')).status, 401);
  assert.deepEqual([(await stranger('GET', '/issues/ISS-032')).status, (await stranger('GET', '/main-old.js')).status], [200, 404]);
  await events.cancel();
});

test('the ready example of the lesson passes', async () => {
  const { passed, failed, stopped } = await runSpec({ folder: join(root, 'practice/e2e'), spec: 'example.spec.ts', pages });
  assert.deepEqual({ passed, failed, stopped }, { passed: 2, failed: [], stopped: '' });
});
