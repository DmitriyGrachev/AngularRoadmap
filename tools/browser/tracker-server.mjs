// The whole tracker in one process, for checks that open a real browser: the built pages, the API of practice/spring-api and its
// panel. Rules and data come from the model that the other checks use (tools/spring-api.test.mjs compares it with Spring itself).
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { createModel } from '../lesson-targets/server.mjs';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'], ISSUE = '/api/issues/ISS-032';
const cookiesOf = ({ headers }) => Object.fromEntries((headers.cookie ?? '').split('; ').filter(Boolean).map(pair => [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)]));
const bodyOf = async request => { const parts = []; for await (const part of request) parts.push(part); return Buffer.concat(parts).toString('utf8'); };
const parsed = text => { try { return JSON.parse(text); } catch { return undefined; } };

/** `pages` is a built application, `change` may damage a file on its way to the browser, `delay` makes every answer late. Returns { url, close }. */
export async function trackerServer({ pages, change = (name, text) => text, delay = 0, port = 0 }) {
  const settings = { spring: true, secured: true }, listeners = new Set(), recent = [];
  let model = createModel(undefined, undefined, settings), mode = 'NORMAL', turn = 0;

  const send = (listener, { id, event }) => listener.write(`id: ${id}\nevent: issue\ndata: ${JSON.stringify(event)}\n\n`);
  const publish = (kind, id = null) => {
    const sent = { id: (recent.at(-1)?.id ?? 0) + 1, event: { kind, id } };
    recent.push(sent); if (recent.length > 100) recent.shift();
    for (const listener of listeners) send(listener, sent);
  };
  /** One request to the API. Whoever listens learns about a successful write, no matter who made it. */
  const respond = request => {
    const [, , area, id, part] = request.path.split('/'), known = model.issues.length, answer = model.respond(request);
    if (request.method !== 'GET' && area === 'issues' && answer.status < 300) {
      if (request.method === 'DELETE' && !part) publish('removed', id); else if (id) publish('changed', id); else if (model.issues.length > known) publish('created', answer.body.id);
    }
    return answer;
  };

  const colleague = action => {
    turn += 1;
    const me = model.open('ivan'), ask = (method, path, body) => respond({ method, path, query: {}, body, ...me, headers: { 'x-xsrf-token': me.csrf } });
    const now = ask('GET', ISSUE).body, change = changes => ask('PATCH', ISSUE, { ...changes, version: now.version });
    if (action === 'create') ask('POST', '/api/issues', { title: `Заявка от коллеги ${turn}`, description: '', priority: 'MEDIUM' });
    if (action === 'priority') change({ priority: PRIORITIES[(PRIORITIES.indexOf(now.priority) + 1) % 3] });
    if (action === 'title') change({ title: `Список тормозит, правка коллеги ${turn}` });
    if (action === 'step') {
      const { version, items } = ask('GET', `${ISSUE}/steps`).body, next = items.find(({ done }) => !done);
      ask('PUT', `${ISSUE}/steps`, { version, items: next ? items.map(step => step === next ? { ...step, done: true } : step) : [...items, { id: null, title: 'Шаг от коллеги', minutes: 30, done: false }] });
    }
  };
  const panel = {
    mode: given => { mode = given.get('mode'); },
    expire: () => model.expire(),
    colleague: given => colleague(given.get('do')),
    reset() { const { sessions } = model; mode = 'NORMAL'; model = createModel(undefined, undefined, settings); for (const [key, value] of sessions) model.sessions.set(key, value); publish('reset'); },
  };

  function listen(request, response) {
    if (!model.sessions.has(cookiesOf(request).SESSION)) { response.writeHead(401).end(); return; }
    response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    response.write('retry: 1000\n: слушаем\n\n');
    const seen = request.headers['last-event-id'];
    if (seen !== undefined) recent.filter(({ id }) => id > Number(seen)).forEach(sent => send(response, sent));
    listeners.add(response); response.on('close', () => listeners.delete(response));
  }
  const ping = setInterval(() => { for (const listener of listeners) listener.write('event: ping\ndata: ok\n\n'); }, 5000);

  async function api(request, response, url) {
    const { SESSION: session, 'XSRF-TOKEN': csrf } = cookiesOf(request), text = await bodyOf(request);
    if (delay || mode === 'SLOW') await new Promise(done => setTimeout(done, mode === 'SLOW' ? 1500 : delay));
    if (mode === 'ERROR') { response.writeHead(500).end(); return; }
    const answer = respond({ method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams), headers: request.headers, body: text ? parsed(text) : undefined, session, csrf });
    if (mode === 'LOST' && request.method !== 'GET' && answer.status < 300) { response.writeHead(504, { 'Content-Type': TYPES['.html'] }).end('<html><body><h1>504 Gateway Timeout</h1></body></html>'); return; }
    const cookies = [];
    if ('session' in answer) cookies.push(answer.session ? `SESSION=${answer.session}; Path=/; HttpOnly; SameSite=Lax` : 'SESSION=; Path=/; Max-Age=0');
    if (answer.csrf) cookies.push(`XSRF-TOKEN=${answer.csrf}; Path=/`);
    response.writeHead(answer.status, { ...answer.headers, 'Cache-Control': 'no-store', 'Content-Type': answer.type ?? (answer.status < 400 ? 'application/json' : 'application/problem+json'), ...(cookies.length ? { 'Set-Cookie': cookies } : {}) });
    response.end(answer.body == null ? undefined : JSON.stringify(answer.body));
  }

  async function page(response, path) {
    const name = path.includes('.') ? path.slice(1) : 'index.html', type = TYPES[extname(name)];
    const text = type && await readFile(join(pages, name), 'utf8').catch(() => null);
    if (text == null) { response.writeHead(404).end(); return; }
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(change(name, text));
  }

  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    try {
      if (url.pathname === '/api/events') listen(request, response);
      else if (url.pathname.startsWith('/api/')) await api(request, response, url);
      else if (request.method === 'POST' && url.pathname.startsWith('/panel/')) { panel[url.pathname.slice(7)]?.(new URLSearchParams(await bodyOf(request))); response.writeHead(204).end(); }
      else await page(response, url.pathname);
    } catch (error) { response.writeHead(500).end(String(error)); }
  });
  await new Promise(done => server.listen(port, '127.0.0.1', done));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise(done => { clearInterval(ping); server.close(done); server.closeAllConnections(); }),
  };
}
