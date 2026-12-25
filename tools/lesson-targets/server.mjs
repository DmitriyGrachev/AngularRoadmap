// The teaching server in memory. createModel() keeps the contract of practice/issue-api/IssueApi.java (tools/java-api.test.mjs compares
// them), server() puts it behind HttpClient and lets a check decide when each answer arrives.
// `spring: true` is the contract of practice/spring-api: versions, Problem Details, creation keys, comments (tools/spring-api.test.mjs);
// `secured: true` adds its sign-in rules.
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const STATUSES = ['OPEN', 'IN_PROGRESS', 'DONE'], PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'], MAX_FILE = 5 * 1024 * 1024;
const ACCOUNTS = { olga: { password: 'olga123', user: { login: 'olga', name: 'Ольга Климова', role: 'ADMIN' } }, ivan: { password: 'ivan123', user: { login: 'ivan', name: 'Иван Серов', role: 'USER' } } };
/** What the server knows and the page does not: the rest of the stock and of the budget. */
const STOCK = { монитор: 3, кабель: 10, стул: 4 }, BUDGET = 90_000, PURCHASE_LIMIT = 100_000;
export const startingLists = () => JSON.parse(readFileSync(join(root, 'practice/issue-api/lists.json'), 'utf8'));
export const startingIssues = () => JSON.parse(readFileSync(join(root, 'practice/issue-api/issues.json'), 'utf8'));

class Refusal extends Error { constructor(status, message, fieldErrors = {}, more = {}) { super(message); Object.assign(this, { status, fieldErrors, ...more }); } }
/** The same refusal as a Problem Details body. Without a type it is a refusal nobody agreed upon: the text there is Spring's own. */
const TITLES = { 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 413: 'Content Too Large', 500: 'Internal Server Error' };
const TYPES = { 401: 'unauthorized', 403: 'forbidden', 404: 'not-found', 409: 'conflict' };
const conflict = current => new Refusal(409, 'Пока вы правили, это изменил кто-то другой.', {}, { type: 'conflict', current });
export function problemBody({ status, message, fieldErrors = {}, type, current }) {
  const errors = Object.entries(fieldErrors).flatMap(([field, texts]) => texts.map(text => ({ field, message: text }))), known = type ?? (errors.length ? 'invalid' : undefined);
  return { ...(known ? { type: `urn:tracker:${known}` } : {}), title: TITLES[status] ?? 'Error', status, ...(known ? { detail: message } : status < 500 ? { detail: 'Failed to read request' } : {}), ...(errors.length ? { errors } : {}), ...(current ? { current } : {}) };
}
const invalid = () => new Refusal(400, 'Неверный JSON или параметры запроса.');
const notAllowed = () => new Refusal(405, 'Метод не поддерживается.');

/** `session` is what the browser would keep in its HttpOnly cookie, `csrf` is readable. `file` is the uploaded File. */
export function createModel(issues = startingIssues(), lists = startingLists(), { spring = false, secured = false } = {}) {
  if (spring) { issues = issues.map(issue => ({ version: 0, ...issue })); lists.versions = Object.fromEntries(Object.keys(lists.steps).map(id => [id, 0])); }
  const created = new Map(), said = new Map(), comments = [];
  let lastIssue = issues.length, lastFile = 0, lastItem = lists.purchase.items.length, lastStep = Object.values(lists.steps).flat().length, lastComment = 0;
  const sessions = new Map(), files = new Map();
  const model = { issues, lists, files, sessions, comments, expire: () => sessions.clear(), open(login = 'olga') { const key = randomUUID(); sessions.set(key, { user: ACCOUNTS[login].user, csrf: randomUUID() }); return { session: key, csrf: sessions.get(key).csrf }; } };

  const signedIn = request => sessions.get(request.session) ?? (() => { throw new Refusal(401, 'Войдите, чтобы продолжить.', {}, { type: 'unauthorized' }); })();
  /** Spring compares the header with the cookie, so a token exists before anybody signs in, and signing in needs it too. */
  const guarded = (request, [area, id, ...rest]) => {
    if (request.method !== 'GET' && (!request.csrf || request.headers?.['x-xsrf-token'] !== request.csrf)) throw new Refusal(403, 'Страница устарела. Обновите её.', {}, { type: 'csrf' });
    if (area === 'session') return;
    const { user } = signedIn(request);
    if (request.method === 'DELETE' && area === 'issues' && id && !rest.length && user.role !== 'ADMIN') throw new Refusal(403, 'Недостаточно прав.', {}, { type: 'forbidden' });
  };
  const protectedWrite = request => { if (spring) return signedIn(request); const session = signedIn(request); if (session.csrf !== request.headers?.['x-xsrf-token']) throw new Refusal(403, 'Нет верного заголовка X-XSRF-TOKEN.'); return session; };
  const taken = (title, except) => issues.some(issue => issue.id !== except && issue.title.toLowerCase() === title.trim().toLowerCase());

  function select(query) {
    const { status = '', priority = '', q = '', sort = 'new', dir = sort === 'title' ? 'asc' : 'desc' } = query, text = q.trim().toLowerCase();
    const newest = (a, b) => b.createdAt.localeCompare(a.createdAt);
    const created = (a, b) => newest(b, a), ascending = { new: created, created, title: (a, b) => a.title.localeCompare(b.title, 'ru'), priority: (a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) };
    if (spring) {
      // First every text has to become a value of its type; the rules about values are looked at only after that.
      const page = Number(query.page ?? 0), size = Number(query.size ?? 10);
      const unreadable = { status: status && !STATUSES.includes(status), priority: priority && !PRIORITIES.includes(priority), page: !Number.isInteger(page), size: !Number.isInteger(size) };
      const odd = Object.values(unreadable).some(Boolean) ? unreadable : { sort: !['new', 'created', 'title', 'priority'].includes(sort), dir: !['asc', 'desc'].includes(dir), page: page < 0, size: size < 1 || size > 100 };
      const wrong = Object.keys(odd).filter(name => odd[name]); if (wrong.length) throw new Refusal(400, 'Проверьте поля.', Object.fromEntries(wrong.map(name => [name, ['Непонятное значение.']])));
    }
    if ((status && !STATUSES.includes(status)) || (priority && !PRIORITIES.includes(priority)) || !Object.hasOwn(ascending, sort) || !['asc', 'desc'].includes(dir)) throw invalid();
    return issues.filter(issue => (!status || issue.status === status) && (!priority || issue.priority === priority) && `${issue.id} ${issue.title}`.toLowerCase().includes(text)).sort((a, b) => (dir === 'asc' ? 1 : -1) * ascending[sort](a, b) || newest(a, b));
  }
  function save(request, old) {
    const { body } = request;
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid();
    const key = request.headers?.['idempotency-key'];
    if (spring) {
      if (['status', 'priority'].some(name => body[name] != null && !(name === 'status' ? STATUSES : PRIORITIES).includes(body[name])) || (old && body.version != null && !Number.isInteger(body.version))) throw invalid();
      request = { ...request, body: Object.fromEntries(Object.entries(body).filter(([, value]) => value !== null)) };
      if (!old && key && created.has(key)) return { status: 201, body: issues.find(({ id }) => id === created.get(key)) };
    }
    return write(request, old, key);
  }
  function write(request, old, creation) {
    const { body } = request, errors = {}, given = key => { if (!Object.hasOwn(body, key)) return undefined; if (typeof body[key] === 'string') return body[key]; errors[key] = ['Ожидается строка.']; return undefined; };
    if (request.query.scenario === 'validation') errors.title = ['Название уже используется в демонстрационном сценарии.'];
    const title = given('title')?.trim(), description = given('description'), status = given('status'), priority = given('priority');
    if (!old || 'title' in body) {
      if (title === undefined || title.length < 3 || title.length > 120) errors.title ??= ['От 3 до 120 символов без пробелов по краям.'];
      else if (!spring && taken(title, old?.id)) errors.title ??= ['Заявка с таким названием уже есть.'];
    }
    if (description?.length > 2000) errors.description = ['Не более 2000 символов.'];
    if ((!old || 'priority' in body) && !PRIORITIES.includes(priority)) errors.priority ??= ['Выберите LOW, MEDIUM или HIGH.'];
    if ('status' in body && !STATUSES.includes(status)) errors.status ??= ['Выберите OPEN, IN_PROGRESS или DONE.'];
    if (spring && old && body.version === undefined) errors.version = ['Пришлите версию, которую меняете.'];
    if (Object.keys(errors).length) throw new Refusal(400, 'Проверьте поля.', errors);
    // Spring checks the version after the annotations and before the rules of the service.
    if (spring && old && body.version !== old.version) throw conflict(old);
    if (spring && title !== undefined && taken(title, old?.id)) throw new Refusal(400, 'Проверьте поля.', { title: ['Заявка с таким названием уже есть.'] });
    const saved = old
      ? { ...old, title: title ?? old.title, description: description ?? old.description, status: status ?? old.status, priority: priority ?? old.priority }
      : { id: `ISS-${String(++lastIssue).padStart(3, '0')}`, title, description: description ?? '', status: 'OPEN', priority, createdAt: new Date().toISOString(), ...(spring ? { version: 0 } : {}) };
    // Hibernate writes only what differs: the same values again do not change the version.
    if (spring && old && ['title', 'description', 'status', 'priority'].some(name => saved[name] !== old[name])) saved.version = old.version + 1;
    if (!old && creation) created.set(creation, saved.id);
    if (old) issues[issues.indexOf(old)] = saved; else issues.push(saved);
    return { status: old ? 200 : 201, body: saved };
  }
  /** Reads the rows of a list. An error names its place the way Spring does: items[2].quantity. */
  function rowsOf({ body }, read) {
    if (!body || typeof body !== 'object' || Array.isArray(body) || !Array.isArray(body.items) || body.items.some(row => !row || typeof row !== 'object' || Array.isArray(row))) throw invalid();
    const errors = {}, fail = (path, text, over = false) => { if (over) errors[path] = [text]; else errors[path] ??= [text]; };
    const text = (row, key, at) => { if (row[key] == null) return null; if (typeof row[key] === 'string') return row[key]; errors[at + key] = ['Ожидается строка.']; return null; };
    const whole = (row, key, at) => { if (row[key] == null) return null; if (Number.isInteger(row[key])) return row[key]; errors[at + key] = ['Ожидается целое число.']; return null; };
    const rows = read({ errors, fail, text, whole, rows: body.items });
    if (Object.keys(errors).length) throw new Refusal(400, 'Проверьте поля.', errors);
    return rows;
  }
  function purchase({ method, body }) {
    if (method === 'GET') return { status: 200, body: lists.purchase };
    if (method !== 'PUT') throw notAllowed();
    let title = '';
    const items = rowsOf({ body }, ({ fail, text, whole, rows, errors }) => {
      const known = new Set(lists.purchase.items.map(({ id }) => id)), names = new Set(); let total = 0;
      // The title is not a row, but its error is written the same way. An explicit null is not a missing field here.
      if (body.title === null) errors.title = ['Ожидается строка.'];
      title = (text(body, 'title', '') ?? '').trim(); if (!title) fail('title', 'Напишите, для чего закупка.');
      const read = rows.map((row, index) => {
        const at = `items[${index}].`, id = text(row, 'id', at), name = (text(row, 'name', at) ?? '').trim(), key = name.toLowerCase(), quantity = whole(row, 'quantity', at), price = whole(row, 'price', at);
        if (id !== null && !known.delete(id)) fail(`${at}id`, `Строки «${name}» на сервере уже нет.`);
        if (!name) fail(`${at}name`, 'Напишите, что купить.'); else if (names.has(key)) fail(`${at}name`, 'Такая строка уже есть.'); else if (key.includes('принтер')) fail(`${at}name`, 'Принтеры покупает только отдел печати.');
        if (name) names.add(key);
        if (quantity === null || quantity < 1 || quantity > 999) fail(`${at}quantity`, 'Количество — от 1 до 999.'); else if (quantity > (STOCK[key] ?? 999)) fail(`${at}quantity`, `У поставщика осталось только ${STOCK[key]}.`, true);
        if (price === null || price < 0 || price > 1_000_000) fail(`${at}price`, 'Цена — от 0 до 1 000 000 ₽.');
        total += (quantity ?? 0) * (price ?? 0); return { id, name, quantity: quantity ?? 0, price: price ?? 0 };
      });
      if (!rows.length) fail('items', 'Добавьте хотя бы одну строку.', true);
      if (total > PURCHASE_LIMIT) fail('items', 'Закупку дороже 100 000 ₽ сначала согласуют.', true); else if (total > BUDGET) fail('budget', 'У отдела осталось 90 000 ₽ на этот месяц.', true);
      return read;
    });
    lists.purchase = { title, items: items.map(item => ({ ...item, id: item.id ?? `i-${++lastItem}` })) };
    return { status: 200, body: lists.purchase };
  }
  /** `known` — the numbers that may come back; null means «not checked here». */
  function readSteps({ fail, text, whole, rows }, known) {
    const read = rows.map((row, index) => {
      const at = `items[${index}].`, id = text(row, 'id', at), title = (text(row, 'title', at) ?? '').trim(), minutes = whole(row, 'minutes', at);
      if (known && id !== null && !known.delete(id)) fail(`${at}id`, `Шаг «${title}» уже удалил кто-то другой.`);
      if (!title || title.length > 200) fail(`${at}title`, 'От 1 до 200 символов.');
      if (minutes !== null && minutes < 1) fail(`${at}minutes`, 'Хотя бы одна минута.', true); if (minutes > 480) fail(`${at}minutes`, 'Шаг длиннее рабочего дня. Разбейте его на части.', true);
      return { id, title, minutes, done: row.done === true };
    });
    if (rows.length > 30) fail('items', 'Не больше 30 шагов в одной заявке.', true);
    return read;
  }
  function steps({ method, body }, issueId) {
    if (!issues.some(({ id }) => id === issueId)) throw new Refusal(404, 'Заявка не найдена.', {}, { type: 'not-found' });
    const old = lists.steps[issueId] ?? [], view = () => ({ ...(spring ? { version: lists.versions[issueId] ?? null } : {}), items: lists.steps[issueId] ?? [] });
    if (method === 'GET') return { status: 200, body: view() };
    if (method !== 'PUT') throw notAllowed();
    if (spring) {
      if (body && typeof body === 'object' && !Array.isArray(body) && body.items == null) throw new Refusal(400, 'Проверьте поля.', { items: ['Пришлите список шагов.'] });
      // Annotations first, then the version, then the rows that somebody has removed. null means «there was no plan yet».
      const next = rowsOf({ body }, tools => readSteps(tools, null)); if ((body.version ?? null) !== (lists.versions[issueId] ?? null)) throw conflict(view());
      const known = new Set(old.map(({ id }) => id)), gone = next.flatMap(({ id, title }, index) => id !== null && !known.delete(id) ? [[`items[${index}].id`, [`Шаг «${title}» уже удалил кто-то другой.`]]] : []);
      const saved = next.map(step => ({ ...step, id: step.id ?? `s-${++lastStep}` }));
      if (gone.length) throw new Refusal(400, 'Проверьте поля.', Object.fromEntries(gone));
      lists.versions[issueId] = (lists.versions[issueId] ?? -1) + 1;
      lists.steps[issueId] = saved; return { status: 200, body: view() };
    }
    const saved = rowsOf({ body }, tools => readSteps(tools, new Set(old.map(({ id }) => id))));
    lists.steps[issueId] = saved.map(step => ({ ...step, id: step.id ?? `s-${++lastStep}` }));
    return { status: 200, body: { items: lists.steps[issueId] } };
  }
  /** Comments of week 19. The author is whoever has signed in, whatever the body says. */
  function commentsOf(request, issueId, commentId) {
    const { method, body } = request, known = () => { if (!issues.some(({ id }) => id === issueId)) throw new Refusal(404, 'Заявка не найдена.', {}, { type: 'not-found' }); };
    const { login, name, role } = (secured ? signedIn(request) : ACCOUNTS.olga).user, view = ({ issue, ...comment }) => comment;
    if (commentId !== undefined) {
      if (method !== 'DELETE') throw notAllowed();
      const at = comments.findIndex(({ id, issue }) => String(id) === commentId && issue === issueId);
      if (at < 0) throw new Refusal(404, 'Комментарий уже удалён.', {}, { type: 'not-found' });
      if (comments[at].author.login !== login && role !== 'ADMIN') throw new Refusal(403, 'Недостаточно прав.', {}, { type: 'forbidden' });
      comments.splice(at, 1); return { status: 204 };
    }
    if (method === 'GET') { known(); return { status: 200, body: { items: comments.filter(({ issue }) => issue === issueId).map(view) } }; }
    if (method !== 'POST') throw notAllowed();
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid();
    const text = typeof body.text === 'string' ? body.text.trim() : '', key = request.headers?.['idempotency-key'];
    if (!text || text.length > 1000) throw new Refusal(400, 'Проверьте поля.', { text: ['От 1 до 1000 символов.'] });
    const earlier = key && comments.find(({ id }) => id === said.get(key));
    if (earlier) return { status: 201, body: view(earlier) };
    known(); const comment = { id: ++lastComment, issue: issueId, author: { login, name }, text, createdAt: new Date().toISOString() };
    comments.push(comment); if (key) said.set(key, comment.id);
    return { status: 201, body: view(comment) };
  }
  const described = ({ content, ...file }) => file;
  const download = (name, type, content) => ({ status: 200, body: content, type, headers: { 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}` } });

  const areas = {
    issues(request, id) {
      const { method, query } = request;
      if (!id) {
        if (method === 'POST') return save(request);
        if (method !== 'GET') throw notAllowed();
        if (spring) select(query);
        const page = Number(query.page ?? 0), size = Number(query.size ?? 10);
        if (!Number.isInteger(page) || !Number.isInteger(size) || page < 0 || size < 1 || size > 100) throw invalid();
        const found = query.scenario === 'empty' ? [] : select(query);
        return { status: 200, body: { items: found.slice(page * size, (page + 1) * size), total: found.length, page, size } };
      }
      const issue = issues.find(item => item.id === id);
      if (!issue) throw new Refusal(404, 'Заявка не найдена.', {}, { type: 'not-found' });
      if (method === 'GET') return { status: 200, body: issue };
      if (method === 'PATCH') return save(request, issue);
      if (method === 'DELETE') { issues.splice(issues.indexOf(issue), 1); delete lists.steps[id]; for (let at = comments.length; at--;) if (comments[at].issue === id) comments.splice(at, 1); return { status: 204 }; }
      throw notAllowed();
    },
    purchase,
    titles({ method, query }) { if (method !== 'GET') throw notAllowed(); return { status: 200, body: { taken: taken(query.title ?? '', query.except) } }; },
    summary({ method }) { if (method !== 'GET') throw notAllowed(); return { status: 200, body: Object.fromEntries(STATUSES.map(status => [status, issues.filter(issue => issue.status === status).length])) }; },
    session(request) {
      if (request.method === 'GET') return { status: 200, body: signedIn(request).user };
      if (request.method === 'POST') {
        const account = Object.hasOwn(ACCOUNTS, request.body?.login ?? '') ? ACCOUNTS[request.body.login] : undefined;
        if (!account || account.password !== request.body.password) throw new Refusal(401, 'Неверный логин или пароль.', {}, { type: 'unauthorized' });
        return { status: 200, body: account.user, ...model.open(request.body.login) };
      }
      if (request.method === 'DELETE') { if (spring) { sessions.delete(request.session); return { status: 204, session: null }; } protectedWrite(request); sessions.delete(request.session); return { status: 204, session: null, csrf: null }; }
      throw notAllowed();
    },
    files(request, id) {
      const { method } = request;
      if (!id) {
        if (method === 'GET') { signedIn(request); return { status: 200, body: [...files.values()].map(described) }; }
        if (method !== 'POST') throw notAllowed();
        protectedWrite(request);
        const { file } = request;
        if (!file) throw new Refusal(400, 'Проверьте поля.', { file: ['Выберите файл.'] });
        if (!file.size) throw new Refusal(400, 'Проверьте поля.', { file: ['Файл пустой.'] });
        if (file.size > MAX_FILE) throw new Refusal(413, 'Файл больше 5 МБ.');
        const saved = { id: `FILE-${++lastFile}`, name: file.name, type: file.type || 'application/octet-stream', size: file.size, createdAt: new Date().toISOString(), content: file };
        files.set(saved.id, saved); return { status: 201, body: described(saved) };
      }
      if (method === 'DELETE') protectedWrite(request); else signedIn(request);
      const saved = files.get(id);
      if (!saved) throw new Refusal(404, 'Файл не найден.');
      if (method === 'GET') return download(saved.name, saved.type, saved.content);
      if (method === 'DELETE') { files.delete(id); return { status: 204 }; }
      throw notAllowed();
    },
    reports(request, name) {
      if (name !== 'issues.csv') throw new Refusal(404, 'Такого отчёта нет.');
      if (request.method !== 'GET') throw notAllowed();
      if (signedIn(request).user.role !== 'ADMIN') throw new Refusal(403, 'Отчёт доступен только администратору.');
      const rows = select(request.query).map(issue => [issue.id, `"${issue.title.replaceAll('"', '""')}"`, issue.status, issue.priority, issue.createdAt].join(';'));
      return download('Заявки.csv', 'text/csv; charset=utf-8', `\uFEFFНомер;Название;Статус;Приоритет;Создана\r\n${rows.join('\r\n')}\r\n`);
    },
  };

  /** One request: { method, path, query, headers, body, session, csrf, file } → { status, body, type?, headers?, session?, csrf? }. */
  model.respond = request => {
    const answer = respond(request); if (!spring) return answer;
    const headers = { ...answer.headers, 'x-request-id': request.headers?.['x-request-id'] ?? `r-${++lastRequest}` };
    // The token arrives with the first answer, whatever it is.
    return { ...answer, headers, ...(secured && !request.csrf && !('csrf' in answer) ? { csrf: randomUUID() } : {}) };
  };
  let lastRequest = 0;
  function respond(request) {
    try {
      const { scenario } = request.query;
      if (scenario === 'error') throw new Refusal(500, 'Демонстрационная ошибка сервера.');
      if (scenario === 'unauthorized') throw new Refusal(401, 'Войдите, чтобы продолжить.', {}, { type: 'unauthorized' });
      if (scenario === 'forbidden') throw new Refusal(403, 'Недостаточно прав.', {}, { type: 'forbidden' });
      const [area, id, ...rest] = request.path.replace(/^\/api\//, '').split('/');
      if (secured) guarded(request, [area, id, ...rest]);
      if (request.path.startsWith('/api/issues/') && rest.length === 1 && rest[0] === 'steps') return steps(request, decodeURIComponent(id));
      if (spring && request.path.startsWith('/api/issues/') && rest[0] === 'comments' && rest.length <= 2) return commentsOf(request, decodeURIComponent(id), rest[1]);
      if (!request.path.startsWith('/api/') || !Object.hasOwn(areas, area) || rest.length) throw new Refusal(404, 'Такого адреса в API нет.');
      return areas[area](request, id && decodeURIComponent(id));
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      return { status: error.status, body: spring ? problemBody(error) : { message: error.message, fieldErrors: error.fieldErrors } };
    }
  }
  return model;
}

/**
 * HttpClient with this server behind it. Interceptors of the application work as usual.
 * By default an answer arrives after `delay` ms; with `hold: true` the check answers itself: request.answer(), request.fail(500), request.offline().
 * `typed` gives every refusal of a check one of our types, so its text is meant for people.
 */
export async function server({ hold = false, delay = 0, issues, login, log, spring = false, secured = false, typed = false } = {}) {
  const [http, { Observable }] = await Promise.all([import('@angular/common/http'), import('rxjs')]);
  const model = createModel(issues, undefined, { spring, secured }), requests = [];
  let session = null;
  const token = () => /(?:^|; )XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1];
  const keep = given => {
    if ('session' in given) session = given.session;
    if ('csrf' in given) document.cookie = given.csrf ? `XSRF-TOKEN=${given.csrf}; path=/` : 'XSRF-TOKEN=; path=/; max-age=0';
  };
  keep(login ? model.open(login) : { session: null, csrf: null });

  const backend = {
    handle: request => new Observable(observer => {
      const url = new URL(request.urlWithParams, 'http://localhost');
      const entry = {
        method: request.method, path: decodeURIComponent(url.pathname), url: decodeURIComponent(request.urlWithParams), query: Object.fromEntries(url.searchParams), request,
        headers: Object.fromEntries(request.headers.keys().map(name => [name.toLowerCase(), request.headers.get(name)])), state: 'pending',
        // A JSON body crosses the network as text: undefined disappears and a class becomes a plain object.
        body: request.body instanceof FormData || request.body == null ? request.body : JSON.parse(JSON.stringify(request.body)),
        file: request.body instanceof FormData ? request.body.get('file') : undefined,
      };
      requests.push(entry); log?.(`→ ${entry.method} ${entry.url}`);
      const finish = (state, status) => { if (entry.state !== 'pending') return false; entry.state = state; log?.(state === 'cancelled' ? `× ${entry.url}` : `← ${status} ${entry.url}`); return true; };
      const failure = (status, error, headers = {}) => new http.HttpErrorResponse({ status, statusText: status ? 'Error' : 'Unknown Error', url: request.urlWithParams, error, headers: new http.HttpHeaders(headers) });
      /** Progress of an upload, if the application asked for it. */
      entry.progress = loaded => { if (request.reportProgress) observer.next({ type: http.HttpEventType.UploadProgress, loaded, total: entry.file?.size }); };
      /** The server does the work now. Its answer is still on the way: give it to entry.answer() later. */
      entry.process = () => model.respond({ ...entry, path: url.pathname, session, csrf: token() });
      entry.answer = (given = entry.process()) => {
        if (!finish('answered', given.status)) return;
        keep(given);
        let body = given.body ?? null;
        // The kind of body follows the request, for a refusal too: whoever asked for a Blob gets the JSON of the error in a Blob.
        if (request.responseType === 'blob' && body !== null) body = body instanceof Blob ? body : new Blob([typeof body === 'string' ? body : JSON.stringify(body)], { type: given.type ?? 'application/json' });
        if (request.responseType === 'text' && body !== null && typeof body !== 'string') body = JSON.stringify(body);
        // Every answer is a new object, the way parsed JSON is.
        if (request.responseType === 'json' && body !== null) body = structuredClone(body);
        if (given.status >= 400) { observer.error(failure(given.status, body, given.headers)); return; }
        observer.next(new http.HttpResponse({ status: given.status, body, url: request.urlWithParams, headers: new http.HttpHeaders(given.headers ?? {}) })); observer.complete();
      };
      entry.fail = (status = 500, message = 'Ошибка сервера.', fieldErrors = {}, more = {}) => entry.answer({ status, body: spring ? problemBody({ status, message, fieldErrors, ...(typed && !Object.keys(fieldErrors).length ? { type: TYPES[status] ?? 'other' } : {}), ...more }) : { message, fieldErrors } });
      /** The server does the work, but the page never learns about it: the connection breaks or a proxy gives up. */
      entry.lose = (status = 0) => { const done = entry.process(); if (status) entry.answer({ status, body: `<html><body><h1>${status} Gateway Timeout</h1></body></html>` }); else entry.offline(); return done; };
      entry.offline = () => { if (finish('failed', 0)) observer.error(failure(0, new Event('error'))); };
      if (request.reportProgress) observer.next({ type: http.HttpEventType.Sent });
      const wait = entry.query.scenario === 'slow' ? 1500 : delay;
      const timer = hold ? undefined : setTimeout(() => { if (entry.file) for (const part of [0.5, 1]) entry.progress(Math.round(entry.file.size * part)); entry.answer(); }, wait);
      return () => { clearTimeout(timer); finish('cancelled'); };
    }),
  };
  /** Other people at other computers: signed in, up to date, never seen by the page. Changes are made in the current version. */
  const others = {}, other = who => secured ? others[who] ??= model.open(who) : null; other('olga');
  const ask = (method, path, { query = {}, body } = {}, who = 'olga') => { const me = other(who); return model.respond({ method, path, query, body, ...(me && { ...me, headers: { 'x-xsrf-token': me.csrf } }) }); };
  return {
    model, requests, expire() { model.expire(); for (const [who, { session: key, csrf }] of Object.entries(others)) model.sessions.set(key, { user: ACCOUNTS[who].user, csrf }); },
    /** What the server would answer now. */
    peek(path, query) { const { status, body } = ask('GET', path, { query }); if (status >= 400) throw new Error(`Проверка устарела: ${path} — ${status}.`); return structuredClone(body); },
    /** Somebody else changes the data. Returns what is saved now. */
    colleague(method, path, body, who) {
      const version = spring && body && method !== 'POST' ? { version: ask('GET', path).body.version } : {}, answer = ask(method, path, { body: body && { ...version, ...body } }, who);
      if (answer.status >= 400) throw new Error(`Проверка устарела: сервер отказал коллеге: ${JSON.stringify(answer.body)}.`); return structuredClone(answer.body);
    },
    get signedIn() { return session !== null && model.sessions.has(session); },
    // Without the second line whenStable() would wait for an answer that the check itself is going to give.
    providers: [{ provide: http.HttpBackend, useValue: backend }, { provide: http.ɵREQUESTS_CONTRIBUTE_TO_STABILITY, useValue: !hold }],
    /** Urls of the requests, for messages and comparisons. */
    log: () => requests.map(({ method, url }) => `${method} ${url}`),
    last() { if (!requests.length) throw new Error('Запрос на сервер не отправлен.'); return requests.at(-1); },
    waiting: () => requests.filter(entry => entry.state === 'pending'),
  };
}
