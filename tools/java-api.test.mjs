import test from 'node:test';
import assert from 'node:assert/strict';
import { startJavaApi, verifyJar } from './java-api.mjs';
import { createModel, startingIssues, startingLists } from './lesson-targets/server.mjs';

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
/** Rows of a list: replaced as a whole, refused with the place of the error, new ones get a number. */
function listSteps() {
  const { purchase, steps } = startingLists(), [monitor, cable, mouse] = purchase.items, [first, second] = steps['ISS-032'];
  const put = (address, items, rest = {}) => ['PUT', address, { body: { ...rest, items } }], buy = (items, title = 'Закупка') => put('/api/purchase', items, { title }), plan = items => put('/api/issues/ISS-032/steps', items);
  return [
    ['GET', '/api/purchase'], ['DELETE', '/api/purchase'], ['PUT', '/api/purchase', { body: null }], ['PUT', '/api/purchase', { body: { title: 'x' } }], ['PUT', '/api/purchase', { body: { title: 'x', items: ['Стол'] } }],
    buy([]), buy([monitor], '  '), ['PUT', '/api/purchase', { body: { items: [monitor] } }], buy([monitor], null), buy([{ ...monitor, quantity: 4 }, { ...cable, name: 'Монитор' }]), buy([{ ...monitor, quantity: 5 }]), buy([{ ...monitor, quantity: 7 }]),
    buy([{ id: 'i-9', name: '', quantity: 0, price: -1 }, { id: monitor.id, name: 5, quantity: '2', price: 1.5 }, monitor, monitor, {}]), buy([{ name: 'Принтер', quantity: 1, price: 10 }, { id: null, name: ' стул ', quantity: 5, price: 10 }]),
    buy([mouse, { id: null, name: ' Стул ', quantity: 1, price: 5400 }, monitor]), ['GET', '/api/purchase'], buy([cable]), buy([{ id: 'i-4', name: 'Стул', quantity: 4, price: 5400 }, { name: 'Лампа', quantity: 1, price: 900 }]), ['GET', '/api/purchase'],
    ['GET', '/api/issues/ISS-032/steps'], ['GET', '/api/issues/ISS-001/steps'], ['GET', '/api/issues/missing/steps'], ['GET', '/api/issues/ISS-032/steps/s-1'], ['GET', '/api/files/FILE-1/steps'], ['POST', '/api/issues/ISS-032/steps', { body: {} }],
    plan([{ ...first, title: ' ' }, { ...second, minutes: 481 }, { id: 's-9', title: 'Удалённый', minutes: 0, done: 'да' }, { title: 'x'.repeat(201), minutes: null, done: false }]), plan(Array.from({ length: 31 }, (_, index) => ({ title: `Шаг ${index}`, minutes: 1 }))),
    plan([second, { id: null, title: ' Новый шаг ', minutes: null, done: true }, { ...first, done: false }]), ['GET', '/api/issues/ISS-032/steps'], plan([]), ['GET', '/api/issues/ISS-032/steps'], ['DELETE', '/api/issues/ISS-004'], ['GET', '/api/issues/ISS-004/steps'],
  ];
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
    ...listSteps(),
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

test('the Java API tells listeners about every change and repeats what they missed', { timeout: 30000 }, async () => {
  const api = await startJavaApi({ port: 8081, quiet: true });
  /** Reads the stream the way a browser does: blocks end with an empty line. */
  const listen = async headers => {
    const response = await fetch(`${api.url}/api/events`, { headers }), reader = response.body.pipeThrough(new TextDecoderStream()).getReader(); let text = '', ended = false;
    const next = async (pings = false) => {
      while (!text.includes('\n\n')) { const { value, done } = await reader.read(); if (done) { ended = true; return null; } text += value; }
      const block = text.slice(0, text.indexOf('\n\n')); text = text.slice(block.length + 2);
      const fields = Object.fromEntries(block.split('\n').map(line => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 2)]));
      return fields.event === 'ping' && !pings ? next(pings) : fields;
    };
    return { response, next, close: () => reader.cancel(), get ended() { return ended; } };
  };
  const send = (method, path, body) => fetch(`${api.url}${path}`, { method, redirect: 'manual', headers: { 'Content-Type': body?.startsWith('{') ? 'application/json' : 'application/x-www-form-urlencoded' }, body });
  try {
    const first = await listen(); assert.equal(first.response.headers.get('content-type'), 'text/event-stream; charset=utf-8'); assert.deepEqual(await first.next(), { retry: '1000' });
    await send('PATCH', '/api/issues/ISS-004', '{"status":"DONE"}'); await send('POST', '/api/issues', '{"title":"Новая заявка","priority":"LOW"}'); await send('DELETE', '/api/issues/ISS-033');
    const events = [await first.next(), await first.next(), await first.next()]; assert.deepEqual(events.map(({ event, data }) => [event, JSON.parse(data)]), [['issue', { kind: 'changed', id: 'ISS-004' }], ['issue', { kind: 'created', id: 'ISS-033' }], ['issue', { kind: 'removed', id: 'ISS-033' }]]);
    await send('PATCH', '/api/issues/ISS-004', '{"status":"WRONG"}'); await send('POST', '/colleague', 'do=change'); assert.equal(JSON.parse((await first.next()).data).kind, 'changed', 'a refused change is not an event');
    assert.deepEqual(await first.next(true), { event: 'ping', data: 'ok' }, 'silence is not a lost connection');
    await send('POST', '/hang-up'); assert.deepEqual([await first.next(), first.ended], [null, true]);
    await send('POST', '/colleague', 'do=create'); await send('POST', '/colleague', 'do=many');
    const again = await listen({ 'Last-Event-ID': events[2].id }); await again.next(); const missed = []; while (missed.length < 22) missed.push(JSON.parse((await again.next()).data).kind);
    assert.deepEqual(missed, ['changed', 'created', ...Array(20).fill('changed')], 'everything after the last known event');
    await send('POST', '/reset'); assert.deepEqual(JSON.parse((await again.next()).data), { kind: 'reset' }); await again.close();
    await send('POST', '/mode', 'mode=gateway'); assert.equal((await fetch(`${api.url}/api/events`)).status, 502);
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
