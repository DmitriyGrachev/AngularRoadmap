import test from 'node:test';
import assert from 'node:assert/strict';
import { startJavaApi, verifyJar } from './java-api.mjs';
import { createModel, startingIssues } from './lesson-targets/server.mjs';

/** Sends the same request to Java and to the model that the automated checks use. */
async function both(api, model, state, method, address, { body, file, csrf = true } = {}) {
  const url = new URL(address, api.url), headers = {};
  if (state.java.session) headers.Cookie = `SESSION=${state.java.session}`;
  if (state.java.csrf && csrf) headers['X-XSRF-TOKEN'] = state.java.csrf;
  let payload;
  if (file) { payload = new FormData(); payload.set('file', file); } else if (body !== undefined) { payload = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
  const response = await fetch(url, { method, headers, body: payload }), text = await response.text();
  for (const cookie of response.headers.getSetCookie()) { const [, name, value] = /^([\w-]+)=([^;]*)/.exec(cookie); state.java[name === 'SESSION' ? 'session' : 'csrf'] = value || null; }
  const answer = model.respond({ method, path: url.pathname, query: Object.fromEntries(url.searchParams), headers: csrf ? { 'x-xsrf-token': state.model.csrf } : {}, body, file, session: state.model.session });
  if ('session' in answer) Object.assign(state.model, { session: answer.session, csrf: answer.csrf });
  const json = response.headers.get('content-type')?.startsWith('application/json');
  return {
    java: { status: response.status, body: text === '' ? undefined : json ? JSON.parse(text) : text, disposition: response.headers.get('content-disposition') ?? undefined },
    model: { status: answer.status, body: json ? answer.body : typeof answer.body?.text === 'function' ? await answer.body.text() : answer.body?.replace(/^\uFEFF/, ''), disposition: answer.headers?.['content-disposition'] },
  };
}
const withoutTime = value => JSON.parse(JSON.stringify(value ?? null, (key, item) => key === 'createdAt' && !/^2026-(09|10)/.test(item) ? 'now' : item));

test('the Java API and the model behind the automated checks give the same answers', { timeout: 60000 }, async () => {
  const api = await startJavaApi({ port: 8081, quiet: true }), model = createModel(), state = { java: {}, model: {} };
  const text = 'x'.repeat(2001), file = new File(['привет, файл'], 'отчёт за год.txt', { type: 'text/plain' });
  const steps = [
    ['GET', '/api/issues'], ['GET', '/api/issues?page=1&size=10'], ['GET', '/api/issues?size=100&sort=title'], ['GET', '/api/issues?size=100&sort=priority'], ...['new&dir=asc', 'created', 'created&dir=asc', 'title&dir=desc', 'priority&dir=asc', 'priority&dir=desc'].map(order => ['GET', `/api/issues?size=100&sort=${order}`]), ['GET', '/api/issues?status=OPEN&priority=HIGH'],
    ['GET', `/api/issues?q=${encodeURIComponent(' ФОРМ ')}`], ['GET', '/api/issues?q=iss-007'], ['GET', '/api/issues?q=zz-no-match'], ['GET', '/api/issues?page=99'],
    ...['page=-1', 'size=0', 'size=101', 'status=UNKNOWN', 'priority=WRONG', 'page=word', 'sort=random', 'sort=title&dir=up', 'scenario=error', 'scenario=empty', 'scenario=unauthorized', 'scenario=forbidden'].map(query => ['GET', `/api/issues?${query}`]),
    ['GET', '/api/issues/ISS-001'], ['GET', '/api/issues/missing'], ['GET', '/api/issues/a%2Fb%20c%3F+'], ['GET', '/api/nothing'], ['GET', '/api/issues/ISS-001/more'], ['PUT', '/api/issues/ISS-001'], ['DELETE', '/api/issues'], ['GET', '/api/summary'],
    ['POST', '/api/issues', { body: { title: ' x ', description: '', priority: 'HIGH' } }], ['POST', '/api/issues', { body: { title: 'Правильное название', description: text, priority: 'HIGH' } }], ['POST', '/api/issues', { body: null }], ['POST', '/api/issues', { body: { title: 5, priority: 'NO', status: 'NO' } }],
    ['POST', '/api/issues', { body: { title: 'не приходит письмо о смене пароля ', priority: 'LOW' } }], ['POST', '/api/issues?scenario=validation', { body: { title: 'Правильное название', priority: 'LOW' } }],
    ['POST', '/api/issues', { body: { title: '  Новая заявка  ', description: 'Описание', priority: 'HIGH' } }], ['PATCH', '/api/issues/ISS-033', { body: { status: 'DONE', priority: 'LOW' } }], ['PATCH', '/api/issues/ISS-033', { body: { title: 'НОВАЯ заявка', description: 'Другое' } }],
    ['PATCH', '/api/issues/ISS-033', { body: { title: 'Фильтр забывает выбор' } }], ['PATCH', '/api/issues/ISS-033', { body: {} }], ['PATCH', '/api/issues/missing', { body: { status: 'DONE' } }],
    ['GET', `/api/titles?title=${encodeURIComponent('новая заявка')}`], ['GET', `/api/titles?title=${encodeURIComponent('новая заявка')}&except=ISS-033`], ['DELETE', '/api/issues/ISS-033'], ['GET', '/api/issues/ISS-033'], ['GET', '/api/summary'],
    ['GET', '/api/session'], ['GET', '/api/files'], ['POST', '/api/session', { body: { login: 'olga', password: 'нет' } }], ['POST', '/api/session', { body: { login: 'ivan', password: 'ivan123' } }], ['GET', '/api/session'], ['GET', '/api/reports/issues.csv'],
    ['POST', '/api/files', { file, csrf: false }], ['POST', '/api/files', { file }], ['POST', '/api/files', { file: new File([], 'пусто.txt', { type: 'text/plain' }) }], ['POST', '/api/files', { file: new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.bin') }],
    ['GET', '/api/files'], ['GET', '/api/files/FILE-1'], ['GET', '/api/files/FILE-9'], ['DELETE', '/api/files/FILE-1', { csrf: false }], ['DELETE', '/api/files/FILE-1'], ['GET', '/api/files'],
    ['DELETE', '/api/session'], ['GET', '/api/session'], ['POST', '/api/session', { body: { login: 'olga', password: 'olga123' } }], ['GET', '/api/reports/issues.csv?status=DONE'], ['GET', '/api/reports/other.csv'],
  ];
  try {
    for (const [method, address, options] of steps) {
      const answers = await both(api, model, state, method, address, options);
      assert.deepEqual(withoutTime(answers.model), withoutTime(answers.java), `${method} ${address} ${options?.body === undefined ? '' : JSON.stringify(options.body).slice(0, 80)}`);
    }
    const panel = (path, mode) => fetch(`${api.url}${path}`, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: mode ? `mode=${mode}` : '' });
    await panel('/mode', 'flaky');
    assert.deepEqual([(await fetch(`${api.url}/api/summary`)).status, (await fetch(`${api.url}/api/summary`)).status], [200, 503]);
    await panel('/mode', 'gateway'); const gateway = await fetch(`${api.url}/api/summary`);
    assert.deepEqual([gateway.status, gateway.headers.get('content-type')], [502, 'text/html; charset=utf-8']);
    await panel('/mode', 'lost');
    const create = () => fetch(`${api.url}/api/issues`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Ответ потерян', priority: 'LOW' }) });
    await assert.rejects(create(), 'the server saves the issue but never answers');
    assert.equal((await create()).status, 400, 'a refusal is not lost');
    assert.deepEqual(await (await fetch(`${api.url}/api/titles?title=${encodeURIComponent('Ответ потерян')}`)).json(), { taken: true });
    await panel('/mode', 'crowded');
    const crowd = await Promise.all(Array.from({ length: 5 }, () => fetch(`${api.url}/api/summary`).then(answer => answer.status)));
    assert.deepEqual(crowd.toSorted(), [200, 200, 200, 503, 503]);
    assert.equal((await fetch(`${api.url}/api/summary`)).status, 200, 'the places are free again');
    await panel('/mode', 'renamed'); const renamed = await (await fetch(`${api.url}/api/issues/ISS-001`)).json();
    assert.deepEqual([renamed.createdAt, typeof renamed.created, renamed.status === 'OPEN'], [undefined, 'string', false]);
    await panel('/reset');
    assert.equal((await (await fetch(`${api.url}/api/issues`)).json()).total, startingIssues().length);
    assert.match(await (await fetch(api.url)).text(), /Пульт учебного сервера/);
  } finally { await api.stop(); }
});

test('the local data of week 8 are the first issues of the server', async context => {
  // In week 9 the learner deletes this file.
  const { ISSUES } = await import('../practice/issue-tracker/src/app/issues-data.ts').catch(() => ({}));
  if (!ISSUES) return context.skip();
  assert.deepEqual(startingIssues().slice(0, ISSUES.length), ISSUES);
});

test('downloaded dependency integrity rejects altered bytes', () => {
  assert.throws(() => verifyJar(Buffer.from('not the pinned library')), /SHA-256/);
});
