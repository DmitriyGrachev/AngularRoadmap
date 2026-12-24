import { randomUUID } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { mock } from 'node:test';
import { loadSolution } from '../solution-loader.mjs';
import { deferred, frozen, loadFile, need, ok, rejected, runFile, same, target, thrown, tick } from './define.mjs';
import { openPage } from './page.mjs';

const answer = (body, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
/** A fake fetch that remembers calls and gives prepared answers. */
function fakeFetch(respond) {
  const calls = [];
  const request = async (url, options = {}) => { calls.push({ url: String(url), options }); return respond(String(url), options); };
  return { request, calls };
}
const query = url => Object.fromEntries(new URL(url, 'http://localhost').searchParams);
const path = url => new URL(url, 'http://localhost').pathname;

/** Lets every continuation that is already possible run, without real time. */
const settle = async () => { for (let step = 0; step < 12; step += 1) await Promise.resolve(); };
/** Search with answers in the hands of the check. */
function searchBench(solution, { honest = true } = {}) {
  const shown = [], requests = [];
  const search = (text, { signal } = {}) => {
    const request = { text, signal, ...deferred() };
    if (honest) signal?.addEventListener('abort', () => request.reject(new DOMException('aborted', 'AbortError')));
    requests.push(request);
    return request.promise;
  };
  return { shown, requests, box: solution.createSearch({ search, show: state => shown.push(state), delay: 300 }) };
}
async function withClock(run) {
  mock.timers.enable({ apis: ['setTimeout'] });
  try { await run(async ms => { mock.timers.tick(ms); await settle(); }); } finally { mock.timers.reset(); }
}

/** Runs the learner's tests against another implementation of the same module. */
const root = resolve(import.meta.dirname, '../..');
async function suiteOn(project, change = source => source) {
  const directory = join(root, '.cache/solutions', randomUUID()), reference = await readFile(join(root, 'author/solutions/w4-04-ex1/select.mjs'), 'utf8');
  const source = change(reference);
  await mkdir(directory, { recursive: true });
  try {
    for (const file of ['select.test.mjs']) await cp(join(project.directory, file), join(directory, file));
    await writeFile(join(directory, 'select.mjs'), source);
    const { code, stdout } = await runFile({ directory }, 'select.test.mjs', ['--test', '--test-reporter=tap']);
    const count = name => Number(new RegExp(`^# ${name} (\\d+)`, 'm').exec(stdout)?.[1] ?? 0);
    return { code, passed: count('pass'), failed: count('fail'), names: [...stdout.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map(match => match[1]) };
  } finally { await rm(directory, { recursive: true, force: true }); }
}
const catches = (promise, from, to) => async project => {
  const { failed } = await suiteOn(project, source => { if (!source.includes(from)) throw new Error(`Проверка устарела: нет «${from}».`); return source.replace(from, to); });
  ok(failed > 0, `Ваши тесты не заметили испорченную реализацию. Нарушенное обещание: ${promise}`);
};

/** A clean copy of the mini project with the learner's edits, so a check never touches the learner's dist. */
const miniFiles = ['package.json', 'src/main.js', 'src/issue-list.js', 'src/format.js'];
async function miniProject(project, run) {
  const directory = join(root, '.cache/solutions', randomUUID()), base = join(root, 'practice/foundations/w4-05-ex1');
  await mkdir(directory, { recursive: true });
  try {
    for (const file of ['build.mjs', 'src']) await cp(join(base, file), join(directory, file), { recursive: true });
    for (const file of miniFiles) await cp(join(project.directory, file), join(directory, file));
    return await run(directory);
  } finally { await rm(directory, { recursive: true, force: true }); }
}
const manifest = async project => {
  const source = await readFile(join(project.directory, 'package.json'), 'utf8');
  try { return JSON.parse(source); } catch (error) { throw new Error(`package.json не разбирается: ${error.message}. В JSON нужны двойные кавычки и нет запятой после последнего поля.`); }
};
const buildMini = directory => runFile({ directory }, 'build.mjs').then(({ code, stderr }) => {
  const [, kind, text] = /\[(ERROR|WARNING)\] (.+)/.exec(stderr) ?? [], place = /^\s+((?:src\/)?[\w.-]+:\d+:\d+):$/m.exec(stderr)?.[1];
  ok(code === 0, `Сборка не проходит: ${text ?? stderr.trim().split('\n')[0]}${place ? ` (${place})` : ''}`);
  ok(!kind, `Сборка прошла с предупреждением, и страница сломана: ${text}${place ? ` (${place})` : ''}`);
});

/** The Java API in memory. With `hold` every answer waits for `call.release()`, so a check decides the order. */
function issueServer() {
  const titles = ['Исправить поиск', 'Проверить форму', 'Подключить список', 'Обновить карточку'], statuses = ['OPEN', 'IN_PROGRESS', 'DONE'];
  const issues = Array.from({ length: 32 }, (_, index) => ({ id: `ISS-${String(index + 1).padStart(3, '0')}`, title: `${titles[index % 4]} · ${index + 1}`, description: '', status: statuses[index % 3], priority: 'LOW', createdAt: '2026-10-01T09:00:00Z' }));
  const server = { issues, calls: [], hold: false, fail: undefined };
  const respond = ({ method, path: address, query: params, body }) => {
    if (server.fail) return answer({ message: server.fail, fieldErrors: {} }, 500);
    if (method === 'PATCH') {
      const issue = issues.find(item => address.endsWith(`/${item.id}`));
      return answer(Object.assign(issue, body));
    }
    const found = issues.filter(issue => (!params.status || issue.status === params.status) && issue.title.toLowerCase().includes((params.q ?? '').toLowerCase()));
    const page = Number(params.page), size = Number(params.size);
    return answer({ items: found.slice(page * size, page * size + size), total: found.length, page, size });
  };
  server.fetch = async (url, options = {}) => {
    const call = { method: options.method ?? 'GET', path: path(url), query: query(url), body: options.body && JSON.parse(options.body), signal: options.signal };
    server.calls.push(call);
    if (server.hold) {
      const gate = deferred();
      call.release = async () => { gate.resolve(); await pause(); };
      options.signal?.addEventListener('abort', () => gate.reject(new DOMException('aborted', 'AbortError')));
      await gate.promise;
    }
    return respond(call);
  };
  return server;
}
/** Response bodies are read through real streams, so continuations need a few turns of the event loop. */
const pause = async () => { for (let step = 0; step < 4; step += 1) await new Promise(done => setImmediate(done)); };
async function openIssues(page, { query: search = '', prepare = () => {} } = {}) {
  const server = issueServer(); prepare(server);
  const view = await openPage(page, { query: search, globals: { fetch: server.fetch } });
  await pause(); view.settle();
  const last = () => { ok(server.calls.length > 0, 'Страница не отправила ни одного запроса: вызовите api.list при открытии.'); return server.calls.at(-1); };
  return { server, view, last, rows: () => view.texts('#issues li h2') };
}
function button(view, row) {
  const items = view.all('#issues li');
  ok(items.length > row, `В списке строк: ${items.length}. Сначала покажите заявки из ответа сервера.`);
  return view.find(items[row].querySelector('button') ?? '#issues li button');
}

export const week04 = {
  'w4-01-ex1': target({
    prediction: async solution => {
      need(solution, 'puzzle', 'prediction');
      const printed = [];
      await solution.puzzle(letter => printed.push(letter)); await tick(20);
      same(printed.length, 5, 'Функцию puzzle менять не нужно.');
      ok(solution.prediction.length === 5, 'Впишите в prediction все пять букв в порядке вывода.');
      ok(solution.prediction[0] === 'А' && solution.prediction[1] === 'Г', 'Сначала выполняется весь обычный код подряд; then, await и setTimeout только откладывают продолжение.');
      ok(solution.prediction[4] === 'Б', 'Таймер ждёт, пока закончатся и обычный код, и все продолжения Promise.');
      same(solution.prediction, printed, 'Продолжения Promise выполняются в том порядке, в каком их поставили в очередь.');
    },
    wait: async solution => {
      need(solution, 'wait');
      mock.timers.enable({ apis: ['setTimeout'] });
      try {
        let done = false;
        const promise = solution.wait(300);
        ok(promise instanceof Promise, 'wait возвращает Promise: return new Promise(resolve => …).');
        promise.then(() => { done = true; });
        mock.timers.tick(299); await Promise.resolve(); await Promise.resolve();
        same(done, false, 'Promise не должен выполниться раньше срока.');
        mock.timers.tick(1); await Promise.resolve(); await Promise.resolve();
        same(done, true, 'Через 300 мс таймер вызывает resolve.');
      } finally { mock.timers.reset(); }
    },
    'loading-and-ready': async solution => {
      need(solution, 'showIssues');
      const shown = [], request = deferred(), issues = [{ id: '1' }];
      const finished = solution.showIssues(() => request.promise, state => shown.push(state));
      same(shown, [{ kind: 'loading' }], 'До ответа показывается только загрузка: данные доступны после await.');
      request.resolve(issues); await finished;
      same(shown, [{ kind: 'loading' }, { kind: 'ready', issues }], 'После ответа показываются заявки.');
    },
    'empty-and-error': async solution => {
      const shown = [];
      await solution.showIssues(async () => [], state => shown.push(state));
      same(shown.at(-1), { kind: 'empty' }, 'Пустой массив — это успешный ответ без заявок.');
      try { await solution.showIssues(async () => { throw new Error('Нет связи'); }, state => shown.push(state)); }
      catch (error) { throw new Error(`Ошибка загрузки вышла наружу: ${error.message}. Поймайте её: await внутри try.`); }
      same(shown.at(-1), { kind: 'error', message: 'Нет связи' }, 'Отказ показывается состоянием error с сообщением.');
      same(shown.filter(state => state.kind === 'loading').length, 2, 'Каждая загрузка начинается с loading.');
    },
    retry: async solution => {
      need(solution, 'retry');
      let calls = 0, active = 0;
      const load = async () => {
        calls += 1; active += 1;
        ok(active === 1, 'Попытки идут по очереди: новая начинается только после отказа прошлой.');
        await tick(2); active -= 1;
        if (calls < 3) throw new Error(`попытка ${calls}`);
        return 'данные';
      };
      same(await solution.retry(load, 5).catch(error => `ошибка «${error.message}»`), 'данные', 'Третья попытка удачна: верните её результат. Если вышла ошибка первой попытки, внутри try не хватает await.');
      same(calls, 3, 'После удачи load больше не вызывается.');
      calls = -10;
      const error = await rejected(solution.retry(load, 2), 'Когда попытки кончились, retry бросает ошибку.');
      same([error.message, calls], ['попытка -8', -8], 'Делается ровно times попыток, наружу выходит последняя ошибка.');
    },
  }),

  'w4-02-ex1': target({
    'list-address': async solution => {
      need(solution, 'createIssueApi');
      const page = { items: [], total: 0, page: 0, size: 10 }, { request, calls } = fakeFetch(() => answer(page)), api = solution.createIssueApi(request);
      same(await api.list(), page, 'list возвращает тело ответа.');
      same([path(calls[0].url), query(calls[0].url)], ['/api/issues', { page: '0', size: '10' }], 'Без условий в адресе только page и size. Незаданный status не должен превращаться в текст undefined.');
      await api.list({ status: 'OPEN', q: ' вход & выход ', page: 2, size: 5 });
      same(query(calls[1].url), { page: '2', size: '5', status: 'OPEN', q: 'вход & выход' }, 'Знак & и русские буквы кодирует URLSearchParams, крайние пробелы убирает trim.');
      await api.list({ status: '', q: '   ' });
      same(query(calls[2].url), { page: '0', size: '10' }, 'Пустые условия в адрес не попадают.');
    },
    'one-issue': async solution => {
      const { request, calls } = fakeFetch(() => answer({ id: 'ISS-1' })), api = solution.createIssueApi(request);
      same(await api.get('ISS-1'), { id: 'ISS-1' }, 'get возвращает заявку.');
      await api.get('a/b?c');
      same(calls.map(call => call.url), ['/api/issues/ISS-1', '/api/issues/a%2Fb%3Fc'], 'id кодируется через encodeURIComponent: косая черта в нём не должна менять адрес.');
    },
    'send-json': async solution => {
      const { request, calls } = fakeFetch(() => answer({ id: 'ISS-33' }, 201)), api = solution.createIssueApi(request);
      const draft = { title: 'Тема', description: '', priority: 'HIGH' };
      same(await api.create(draft), { id: 'ISS-33' }, 'create возвращает созданную заявку.');
      await api.change('ISS-1', { status: 'DONE' });
      same(calls.map(call => [call.options.method, call.url]), [['POST', '/api/issues'], ['PATCH', '/api/issues/ISS-1']], 'Создание — POST, изменение — PATCH.');
      same(calls.map(call => new Headers(call.options.headers).get('Content-Type')), ['application/json', 'application/json'], 'Без заголовка Content-Type сервер не узнает, что тело — JSON.');
      ok(calls.every(call => typeof call.options.body === 'string'), 'Тело запроса — строка: JSON.stringify.');
      same(calls.map(call => JSON.parse(call.options.body)), [draft, { status: 'DONE' }], 'Тело содержит переданные поля без изменений.');
    },
    'http-error': async solution => {
      need(solution, 'ApiError');
      const body = { message: 'Проверьте поля.', fieldErrors: { title: ['От 3 до 120 символов'] } }, api = solution.createIssueApi(fakeFetch(() => answer(body, 400)).request);
      const error = await rejected(api.create({ title: '' }), 'fetch не считает ответ 400 ошибкой: проверьте response.ok сами.');
      ok(error instanceof solution.ApiError, `Нужен throw new ApiError(…), а получено: ${error.name}: ${error.message}.`);
      same([error.status, error.message, error.fieldErrors], [400, body.message, body.fieldErrors], 'Статус, сообщение и ошибки полей берутся из ответа.');
      const missing = await rejected(solution.createIssueApi(fakeFetch(() => answer({ message: 'Заявка не найдена.' }, 404)).request).get('ISS-9'), 'Ответ 404 — тоже ошибка.');
      same([missing.status, missing.fieldErrors], [404, {}], 'Если ошибок полей нет, fieldErrors — пустой объект.');
    },
    'not-json': async solution => {
      const error = await rejected(solution.createIssueApi(fakeFetch(() => answer('<html>Bad Gateway</html>', 502)).request).list(), 'Ответ 502 — ошибка.');
      ok(error instanceof solution.ApiError, `Тело ошибки может быть не JSON, и разбор упадёт раньше вашего throw. Сейчас наружу вышло: ${error.name}: ${error.message}.`);
      same([error.status, error.message], [502, 'Сервер ответил 502'], 'Без сообщения от сервера назовите хотя бы статус.');
    },
    network: async solution => {
      const error = await rejected(solution.createIssueApi(async () => { throw new TypeError('Failed to fetch'); }).list(), 'Без соединения запрос заканчивается ошибкой.');
      ok(error instanceof solution.ApiError, `Ошибку fetch нужно поймать и заменить на ApiError, а получено: ${error.name}: ${error.message}.`);
      same([error.status, error.message], [0, 'Нет связи с сервером'], 'Технический текст «Failed to fetch» пользователю не помогает.');
    },
    abort: async solution => {
      const { request, calls } = fakeFetch((url, options) => new Promise((resolve, reject) => {
        const stop = () => reject(new DOMException('This operation was aborted', 'AbortError'));
        if (!options.signal) { resolve(answer({ items: [] })); return; }
        if (options.signal.aborted) stop(); else options.signal.addEventListener('abort', stop);
      })), api = solution.createIssueApi(request);
      for (const start of [signal => api.list({}, { signal }), signal => api.get('ISS-1', { signal })]) {
        const controller = new AbortController(), pending = start(controller.signal);
        controller.abort();
        const error = await rejected(pending, 'signal не дошёл до fetch: передайте его в настройках запроса.');
        same(error.name, 'AbortError', 'Отмена — не поломка: AbortError выходит наружу без изменений.');
      }
      same(calls.length, 2, 'На каждый вызов — один запрос.');
    },
  }),

  'w4-03-ex1': target({
    'dashboard-together': async solution => {
      need(solution, 'loadDashboard');
      const started = [], gates = { user: deferred(), issues: deferred(), news: deferred() };
      const source = name => () => { started.push(name); return gates[name].promise; };
      const result = solution.loadDashboard({ user: source('user'), issues: source('issues'), news: source('news') });
      await settle();
      same([...started].sort(), ['issues', 'news', 'user'], 'Все три запроса уходят сразу, не дожидаясь друг друга.');
      gates.news.resolve(['новость']); gates.issues.resolve(['заявка']); gates.user.resolve('Анна');
      same(await result, { user: 'Анна', issues: ['заявка'], news: ['новость'], warnings: [] }, 'Результат собирается по именам, а не по порядку ответов.');
    },
    'dashboard-failures': async solution => {
      const good = { user: async () => 'Анна', issues: async () => [], news: async () => [] }, fail = text => async () => { throw new Error(text); };
      const result = await solution.loadDashboard({ ...good, news: fail('новости лежат') }).catch(error => { throw new Error(`Отказ новостей не должен ронять страницу, а вышла ошибка «${error.message}».`); });
      same(result, { user: 'Анна', issues: [], news: [], warnings: ['news'] }, 'Без новостей страница работает и честно сообщает об этом в warnings.');
      const error = await rejected(solution.loadDashboard({ ...good, issues: fail('заявки лежат') }), 'Без заявок показывать нечего: ошибка выходит наружу.');
      same(error.message, 'заявки лежат', 'Наружу выходит исходная ошибка.');
    },
    'close-all': async solution => {
      need(solution, 'closeAll');
      let active = 0, most = 0; const order = [];
      const close = async id => { active += 1; most = Math.max(most, active); order.push(id); await tick(id === '1' ? 8 : 2); active -= 1; if (id === '2') throw new Error('Уже закрыта'); };
      const result = await solution.closeAll(['1', '2', '3'], close);
      const snapshot = structuredClone(result); await tick(40);
      same(snapshot, { done: ['1', '3'], failed: [{ id: '2', message: 'Уже закрыта' }] }, 'Итог возвращается, когда закончены все запросы. forEach не ждёт async-функцию: нужен for…of.');
      same([most, order], [1, ['1', '2', '3']], 'Запросы идут по одному и по порядку, отказ второго не отменяет третий.');
    },
    'search-pause': async solution => withClock(async pass => {
      need(solution, 'createSearch');
      const { shown, requests, box } = searchBench(solution);
      box.input('п'); await pass(200); box.input('пи'); await pass(200); box.input('пис');
      same([requests.length, shown], [0, []], 'Пока человек печатает, запросов нет.');
      await pass(300);
      same([requests.map(request => request.text), shown], [['пис'], [{ kind: 'loading' }]], 'После паузы уходит один запрос с последним текстом и показывается загрузка.');
      requests[0].resolve(['Письмо']); await settle();
      same(shown.at(-1), { kind: 'ready', items: ['Письмо'] }, 'Ответ показывается состоянием ready.');
    }),
    'search-latest': async solution => withClock(async pass => {
      for (const honest of [true, false]) {
        const { shown, requests, box } = searchBench(solution, { honest });
        box.input('письмо'); await pass(300); box.input('вход'); await pass(300);
        ok(requests[0].signal?.aborted, 'Новый ввод отменяет прежний запрос: передайте signal и вызовите abort().');
        requests[1].resolve(['Вход']); await settle(); requests[0].resolve(['Письмо']); await settle();
        same(shown, [{ kind: 'loading' }, { kind: 'loading' }, { kind: 'ready', items: ['Вход'] }], honest ? 'Отменённый запрос не должен попасть на экран ни ошибкой, ни результатом.' : 'Опоздавший ответ на старый текст затёр новый. Перед show проверьте, что запрос всё ещё последний.');
      }
    }),
    'search-error': async solution => withClock(async pass => {
      const { shown, requests, box } = searchBench(solution);
      box.input('письмо'); await pass(300); requests[0].reject(new Error('Нет связи')); await settle();
      same(shown.at(-1), { kind: 'error', message: 'Нет связи' }, 'Настоящая ошибка показывается.');
      box.input('письма'); await pass(300); requests[1].resolve([]); await settle();
      same(shown.at(-1), { kind: 'ready', items: [] }, 'После ошибки поиск продолжает работать.');
    }),
    'search-stop': async solution => withClock(async pass => {
      const first = searchBench(solution, { honest: false });
      first.box.input('письмо'); first.box.stop(); await pass(300);
      same(first.requests.length, 0, 'stop отменяет и ожидание паузы.');
      first.box.input('письмо'); await pass(300); first.box.stop(); first.requests[0]?.resolve(['Письмо']); await settle();
      same(first.shown, [{ kind: 'loading' }], 'После stop ответ не показывается.');
    }),
  }),

  'w4-04-ex1': target({
    'fixed-code': async project => {
      const solution = await loadFile(project, 'select.mjs');
      need(solution, 'selectIssues', 'loadPage');
      const issues = frozen([{ id: '1', title: 'Вход', status: 'OPEN' }, { id: '2', title: 'Ёлка', status: 'DONE' }, { id: '3', title: 'входящие письма', status: 'OPEN' }, { id: '4', title: 'Архив', status: 'OPEN' }]);
      const pick = query => { const { items, total } = solution.selectIssues(issues, query); return [items.map(issue => issue.id), total]; };
      same(pick({ q: ' ВХОД ' }), [['1', '3'], 2], 'Поиск не учитывает регистр и крайние пробелы.');
      same(pick({ size: 2 }), [['4', '1'], 4], 'total — число всех подходящих заявок, а не размер страницы.');
      same(pick({ status: 'OPEN', page: 1, size: 2 }), [['3'], 3], 'Вторая страница продолжает первую.');
      ok(thrown(() => solution.selectIssues(issues, { size: 0 }), 'Нулевой размер страницы — ошибка.') instanceof RangeError, 'Нулевой размер страницы — RangeError.');
    },
    'accepts-correct': async project => {
      const { passed, names } = await suiteOn(project);
      ok(names.length === 0, `На верной реализации ваши тесты падают: ${names.map(name => `«${name}»`).join(', ')}. Сверьте ожидание с договором в README.`);
      ok(passed >= 5, `Сейчас тестов: ${passed}. Договор обещает больше: статус, поиск, порядок, total, вторую страницу, неизменность входа, загрузку.`);
    },
    'catches-status': catches('выбирается только заданный статус.', 'issue.status === status', 'issue.status !== status'),
    'catches-search': catches('поиск не учитывает регистр.', 'issue.title.toLowerCase()', 'issue.title'),
    'catches-total': catches('total считает все подходящие заявки, а не только показанные.', 'total: matches.length', 'total: items.length'),
    'catches-page': catches('номер страницы сдвигает начало списка.', 'page * size, page * size + size', '0, size'),
    'catches-mutation': catches('исходный массив остаётся прежним.', 'const matches = issues\n    .filter', 'issues.sort((a, b) => a.title.localeCompare(b.title, \'ru\'));\n  const matches = issues\n    .filter'),
    'catches-load-error': catches('отказ загрузки — ошибка, а не пустая страница.', "throw new Error('Не удалось загрузить заявки', { cause: error });", 'issues = [];'),
  }, { file: 'select.mjs', kind: 'project', editablePaths: ['select.mjs', 'select.test.mjs'], timeoutMs: 60000 }),

  'w4-05-ex1': target({
    'module-type': async project => {
      const { type } = await manifest(project);
      same(type, 'module', 'Файлы .js в проекте написаны с import и export. Об этом Node узнаёт из поля type.');
      for (const file of miniFiles.slice(1)) ok(!/\brequire\(|\bmodule\.exports/.test(await readFile(join(project.directory, file), 'utf8')), `${file} ещё пользуется старыми модулями: замените require и module.exports на import и export.`);
    },
    'exact-names': async project => miniProject(project, async directory => {
      const names = await readdir(join(directory, 'src'));
      for (const file of names.filter(name => name.endsWith('.js'))) {
        const source = await readFile(join(directory, 'src', file), 'utf8');
        for (const [, name] of source.matchAll(/from\s+['"]\.\/([^'"]+)['"]/g)) {
          const other = names.find(item => item.toLowerCase() === name.toLowerCase());
          ok(names.includes(name), other ? `src/${file} просит ./${name}, а файл называется ${other}. На Windows это сработает, на сервере сборки с Linux — нет.` : `src/${file} просит ./${name}, такого файла нет.`);
        }
      }
    }),
    build: project => miniProject(project, buildMini),
    page: project => miniProject(project, async directory => {
      await buildMini(directory);
      const files = await readdir(join(directory, 'dist')), script = files.find(name => /^main-\w+\.js$/.test(name));
      const view = await openPage(await loadSolution({ kind: 'page' }, join(directory, 'dist', script)));
      same([view.text('#total'), view.texts('#issues li')], ['Всего: 3 заявки', ['1 октября — Не приходит письмо', '2 октября — Кнопка «Сохранить» не отвечает', '5 октября — Фильтр забывает выбор']], 'Собранная страница показывает сводку и список.');
    }),
    tests: project => miniProject(project, async directory => {
      const command = (await manifest(project)).scripts?.test ?? '';
      ok(/^node --test /.test(command), 'Команда test запускает node --test с путём к файлу тестов.');
      const file = command.replace(/^node --test /, '').trim();
      ok((await readdir(join(directory, 'src'))).includes(file.replace(/^(\.\/)?src\//, '')), `Команда test ищет файл ${file}, такого нет. Посмотрите настоящее имя в папке src.`);
      const { code, stdout } = await runFile({ directory }, file, ['--test', '--test-reporter=tap']);
      ok(code === 0 && /^# pass 2$/m.test(stdout), `Готовые тесты не проходят: ${/^# (\w*Error: .+)$/m.exec(stdout)?.[1] ?? /not ok \d+ - (.+)/.exec(stdout)?.[1] ?? 'см. вывод команды test'}`);
    }),
  }, { file: 'package.json', kind: 'project', editablePaths: miniFiles, timeoutMs: 60000 }),

  'w4-workshop-ex1': target({
    'first-page': async page => {
      const { server, view, rows } = await openIssues(page, { prepare: server => { server.hold = true; } });
      same(server.calls.map(call => [call.method, call.path, call.query]), [['GET', '/api/issues', { page: '0', size: '10' }]], 'При открытии уходит один запрос первой страницы.');
      same([view.text('#summary'), view.find('#next').disabled, view.find('#empty').hidden], ['Загружаем…', true, true], 'Пока ответа нет, страница сообщает о загрузке, а листать нельзя.');
      await server.calls[0].release();
      same(rows(), server.issues.slice(0, 10).map(issue => issue.title), 'Показываются десять заявок в порядке сервера.');
      const [first, second, third] = view.all('#issues li');
      same([first, second, third].map(row => [row.dataset.id, ['Открыта', 'В работе', 'Закрыта'].find(word => row.textContent.includes(word)), view.text(row.querySelector('button'))]), [['ISS-001', 'Открыта', 'Взять в работу'], ['ISS-002', 'В работе', 'Закрыть'], ['ISS-003', 'Закрыта', 'Открыть снова']], 'В строке — data-id, статус словами и кнопка следующего действия.');
      same([view.text('#summary'), view.text('#page'), view.find('#previous').disabled, view.find('#next').disabled], ['Найдено: 32', 'Страница 1 из 4', true, false], 'Итог и страницы считаются по total из ответа.');
      ok(view.find('#failure').hidden && view.find('#empty').hidden, 'При удаче сообщения об ошибке и о пустом списке скрыты.');
    },
    pages: async page => {
      const { server, view, last, rows } = await openIssues(page);
      view.click('#next'); await pause();
      same([last().query.page, view.window.location.search, view.text('#page')], ['1', '?page=2', 'Страница 2 из 4'], 'Сервер считает страницы с нуля, а человек и адрес — с единицы.');
      same(rows()[0], server.issues[10].title, 'Вторая страница начинается с одиннадцатой заявки.');
      view.click('#next'); await pause(); view.click('#next'); await pause();
      same([rows().length, view.find('#next').disabled, view.find('#previous').disabled], [2, true, false], 'На последней странице вперёд идти некуда.');
      const before = view.window.history.length; view.click('#previous'); await pause();
      ok(view.window.history.length > before, 'Переход по страницам добавляет запись в историю: pushState.');
    },
    filters: async page => {
      const { server, view, last, rows } = await openIssues(page, { query: '?page=3' });
      view.choose('#status', 'DONE'); await pause();
      same([last().query, view.window.location.search], [{ page: '0', size: '10', status: 'DONE' }, '?status=DONE'], 'Новое условие начинает список с первой страницы, номер исчезает из адреса.');
      const count = server.calls.length, history = view.window.history.length;
      await withClock(async pass => {
        for (const text of ['ф', 'фо', 'фор']) { view.type('#q', text); await pass(100); }
        same(server.calls.length, count, 'Пока человек печатает, запросов нет.');
        await pass(300);
      });
      await pause();
      same([server.calls.length, last().query], [count + 1, { page: '0', size: '10', status: 'DONE', q: 'фор' }], 'Через 300 мс после последней буквы уходит один запрос.');
      same([new URLSearchParams(view.window.location.search).get('q'), view.window.history.length], ['фор', history], 'Поиск виден в адресе, но не засоряет историю: replaceState.');
      same(rows(), server.issues.filter(issue => issue.status === 'DONE' && issue.title.includes('фор')).map(issue => issue.title), 'Показываются найденные заявки.');
    },
    address: async page => {
      const { view, server, last } = await openIssues(page, { query: `?status=OPEN&q=${encodeURIComponent('форму')}` });
      same([server.calls.length, last().query], [1, { page: '0', size: '10', status: 'OPEN', q: 'форму' }], 'По ссылке сразу уходит один запрос с условиями из адреса.');
      same([view.find('#status').value, view.find('#q').value], ['OPEN', 'форму'], 'Поля показывают условия из адреса.');
      view.window.history.pushState(null, '', '?status=DONE&page=2'); view.window.dispatchEvent(new view.window.Event('popstate')); await pause();
      same([last().query, view.find('#status').value, view.find('#q').value], [{ page: '1', size: '10', status: 'DONE' }, 'DONE', ''], 'По кнопке «Назад» браузер присылает popstate: прочитайте адрес заново.');
      const wrong = await openIssues(page, { query: '?status=HACK&page=-7' });
      same(wrong.last().query, { page: '0', size: '10' }, 'Адрес может быть любым: неизвестный статус и неверная страница заменяются значениями по умолчанию.');
    },
    latest: async page => {
      const { server, view, rows } = await openIssues(page, { prepare: server => { server.hold = true; } });
      view.choose('#status', 'DONE'); view.choose('#status', 'OPEN'); await pause();
      same(server.calls.length, 3, 'Запросов должно быть три: при открытии и на каждый выбор статуса.');
      const [first, second, third] = server.calls;
      ok(first.signal?.aborted && second.signal?.aborted && !third.signal.aborted, 'Новый запрос отменяет прежний: передайте signal в api.list.');
      await third.release();
      same([rows()[0], view.text('#summary'), view.find('#failure').hidden], [server.issues[0].title, 'Найдено: 11', true], 'Видны результаты последнего запроса, отмена не показывается ошибкой.');
    },
    'failure-and-empty': async page => {
      const { server, view, rows } = await openIssues(page, { query: '?page=2', prepare: server => { server.fail = 'Сервер отдыхает'; } });
      same([view.find('#failure').hidden, view.text('#failure-text'), rows(), view.find('#empty').hidden, view.find('#next').disabled], [false, 'Сервер отдыхает', [], true, true], 'Ошибка показывает сообщение сервера и не выдаёт себя за пустой список.');
      server.fail = undefined; view.click('#retry'); await pause();
      same([view.find('#failure').hidden, rows()[0], server.calls[1].query.page], [true, server.issues[10].title, '1'], 'Повтор отправляет тот же запрос: страница и условия сохраняются.');
      const nothing = await openIssues(page, { query: '?q=zzz' });
      same([nothing.view.find('#empty').hidden, nothing.view.find('#failure').hidden, nothing.view.text('#summary')], [false, true, 'Найдено: 0'], 'Пустой ответ — не ошибка: виден #empty.');
    },
    'change-status': async page => {
      const { server, view, last } = await openIssues(page);
      server.hold = true;
      const row = button(view, 0); view.click(row); row.click(); await pause();
      const sent = server.calls.filter(call => call.method === 'PATCH');
      same(sent.map(call => [call.path, call.body]), [['/api/issues/ISS-001', { status: 'IN_PROGRESS' }]], 'Нажатие отправляет один PATCH со следующим статусом. Второе нажатие, пока ответа нет, ничего не меняет.');
      ok(button(view, 0).disabled, 'Пока сервер думает, кнопка этой строки выключена.');
      ok(!button(view, 1).disabled, 'Остальные строки работают как обычно.');
      ok(view.all('#issues li')[0].textContent.includes('Открыта'), 'До ответа сервера статус в строке прежний.');
      server.issues[0].title = 'Тему изменил коллега'; await last().release();
      const first = view.all('#issues li')[0];
      ok(first.textContent.includes('В работе') && first.textContent.includes('Тему изменил коллега'), 'После ответа строка показывает заявку из ответа сервера, а не догадку страницы.');
      same([view.text(first.querySelector('button')), first.querySelector('button').disabled], ['Закрыть', false], 'Кнопка предлагает следующее действие.');
    },
    'change-failure': async page => {
      const { server, view } = await openIssues(page);
      server.issues[2].title = '<img src=x> <b>тема</b>'; server.fail = 'Заявку удалили';
      view.click(button(view, 1)); await pause();
      const rows = view.all('#issues li');
      ok(rows[1].textContent.includes('Заявку удалили') && rows[1].textContent.includes('В работе'), 'При отказе строка показывает причину и прежний статус.');
      same([button(view, 1).disabled, rows.length, view.find('#failure').hidden], [false, 10, true], 'Попытку можно повторить, список на месте.');
      server.fail = undefined; view.click('#next'); await pause(); view.click('#previous'); await pause();
      same([view.all('#issues img, #issues b').length, view.texts('#issues li h2')[2]], [0, '<img src=x> <b>тема</b>'], 'Тема выводится как текст: textContent, а не innerHTML.');
    },
  }, { file: 'main.js', kind: 'page', editablePaths: ['main.js', 'view.js'] }),
};
