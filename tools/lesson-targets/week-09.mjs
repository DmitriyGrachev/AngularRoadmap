import { need, ok, same, tick } from './define.mjs';
import { component, members, openApp, render, service, visit } from './render.mjs';
import { server } from './server.mjs';
import { specSuite } from './suites.mjs';

/** Subscribes once and waits for the outcome: { value } or { error }. */
const outcome = request$ => new Promise(done => { let value; request$.subscribe({ next: next => { value = next; }, error: error => done({ error }), complete: () => done({ value }) }); });
/** The learner's service with the teaching server behind HttpClient. */
async function client(token, options) {
  const http = await server(options);
  return { http, api: await service(token, ...http.providers) };
}
const text = error => (error?.status === undefined ? String(error?.message ?? error) : `HTTP ${error.status}`);

/** Counts timers that are still running, started from now on. Nobody but the learner's code may use timers meanwhile. */
function watchTimers() {
  const { setInterval: start, clearInterval: stop, setTimeout: once, clearTimeout: cancel } = globalThis, running = new Set();
  globalThis.setInterval = (action, ms, ...rest) => { const timer = start(action, ms, ...rest); running.add(timer); return timer; };
  globalThis.clearInterval = timer => { running.delete(timer); stop(timer); };
  globalThis.setTimeout = (action, ms, ...rest) => { const timer = once((...given) => { running.delete(timer); action(...given); }, ms, ...rest); running.add(timer); return timer; };
  globalThis.clearTimeout = timer => { running.delete(timer); cancel(timer); };
  return { running, wait: ms => new Promise(done => once(done, ms)), restore: () => Object.assign(globalThis, { setInterval: start, clearInterval: stop, setTimeout: once, clearTimeout: cancel }) };
}
async function withTimers(action) { const timers = watchTimers(); try { return await action(timers); } finally { timers.restore(); } }
/** The duty panel with the teaching server behind it. */
async function panel(solution, inputs = {}) {
  const http = await server(), view = await render(solution.DutyPanel, { inputs: { step: 15, ...inputs }, providers: http.providers });
  await view.stable();
  return Object.assign(view, { http, left: async () => { await view.stable(); return view.text('.left'); } });
}

/** A page component with the teaching server behind it. By default the check answers every request itself. */
async function page(Component, options = { hold: true }, inputs = {}) {
  const http = await server(options), view = await render(Component, { inputs, providers: http.providers });
  return Object.assign(view, {
    http,
    /** Which of the listed elements are on the page now. */
    shown: async (...selectors) => { await view.stable(); return selectors.filter(selector => view.all(selector).length); },
    async answer(given) { http.last().answer(given); await view.stable(); },
    async fail(status, message) { http.last().fail(status, message); await view.stable(); },
  });
}
/** Types a script of texts in virtual time and records requests and states: { asked: ['ab at 300'], seen: ['300 loading'] }. */
async function typing(solution, script, answers = {}) {
  const { TestScheduler } = await import('rxjs/testing'), { Observable, timer, throwError, switchMap, of } = await import('rxjs');
  const asked = [], cancelled = [], seen = [], scheduler = new TestScheduler(() => {});
  scheduler.run(({ flush }) => {
    const text$ = new Observable(observer => { const parts = script.map(([at, text]) => timer(at).subscribe(() => observer.next(text))); return () => parts.forEach(part => part.unsubscribe()); });
    const find = q => new Observable(observer => {
      asked.push(`${q} на ${scheduler.now()} мс`); let done = false;
      const { after = 50, fail = false } = answers[q] ?? {};
      const work = timer(after).pipe(switchMap(() => fail ? throwError(() => new Error('сбой')) : of({ items: [{ id: q, title: q }], total: 1, page: 0, size: 10 }))).subscribe({ next: value => observer.next(value), error: error => { done = true; observer.error(error); }, complete: () => { done = true; observer.complete(); } });
      return () => { if (!done) cancelled.push(q); work.unsubscribe(); };
    });
    const subscription = solution.searchStates(text$, find).subscribe({ next: state => seen.push(state.kind === 'ready' ? `ready ${state.value.items[0].id}` : state.kind), error: error => seen.push(`поток упал: ${error.message}`) });
    timer(5000).subscribe(() => subscription.unsubscribe());
    flush();
  });
  return { asked, cancelled, seen };
}
/** The routed page of w9-05 opened at an address; the check answers the requests. */
async function queue(solution, url) {
  const http = await server({ hold: true }), view = await visit(solution.routes, url, { providers: http.providers });
  return Object.assign(view, {
    http, hrefs: selector => view.all(selector).map(link => decodeURI(link.getAttribute('href'))),
    shown: async (...selectors) => { await view.stable(); return selectors.filter(selector => view.all(selector).length); },
    async answer(given) { http.last().answer(given); await view.stable(); }, async fail(status, message) { http.last().fail(status, message); await view.stable(); },
  });
}
/** The learner's whole tracker opened at an address. Several requests run at once, so an answer names its path. */
async function tracker(solution, url) {
  const http = await server({ hold: true }), view = await openApp(solution.App, solution.appConfig, url, { providers: http.providers });
  const pending = path => {
    const found = http.waiting().findLast(entry => entry.path === path);
    if (!found) throw new Error(`Нет запроса ${path}, который ждёт ответа. Сейчас ждут: ${http.waiting().map(entry => `${entry.method} ${entry.url}`).join(', ') || 'никакие'}.`);
    return found;
  };
  return Object.assign(view, {
    http, field: name => view.find(`[name="${name}"]`),
    ids: () => view.all('.issue-row').map(row => /ISS-\d+/.exec(row.textContent)?.[0]),
    hrefs: selector => view.all(selector).map(link => decodeURI(link.getAttribute('href'))),
    parameters: () => Object.fromEntries(new URL(view.url(), 'http://x').searchParams),
    shown: async (...selectors) => { await view.stable(); return selectors.filter(selector => view.all(selector).length); },
    async answer(path, given) { pending(path).answer(given); await view.stable(); },
    async fail(path, status, message) { pending(path).fail(status, message); await view.stable(); },
    /** Queries of all list requests. The usual order may be sent or left out: the server understands both. */
    asked: () => http.requests.filter(entry => entry.path === '/api/issues').map(({ query: { sort, ...query } }) => sort && sort !== 'new' ? { ...query, sort } : query),
    press: label => view.click(view.all('main button').find(button => button.textContent.trim() === label) ?? `button «${label}»`),
  });
}
const states = http => http.requests.map(({ state }) => state);

export const week09 = {
  'w9-01-ex1': component({
    list: async solution => {
      need(solution, 'IssueApi', 'explain');
      const { http, api } = await client(solution.IssueApi); members(api, 'list', 'get', 'create', 'changeStatus');
      const ask = async (query, expected, message) => {
        const { value, error } = await outcome(api.list(query));
        ok(!error, `list(${JSON.stringify(query)}) закончился ошибкой: ${text(error)}`);
        same([http.last().path, http.last().query], ['/api/issues', expected], message);
        return value;
      };
      const first = await ask({ page: 0 }, { page: '0', size: '10' }, 'list({ page: 0 }) просит первую страницу по 10 заявок. Незаданные фильтры в адрес не попадают.');
      same([first?.items?.length, first?.total], [10, 32], 'Метод возвращает тело ответа целиком: { items, total, page, size }.');
      await ask({ page: 2, status: 'DONE', priority: 'LOW', q: 'справке' }, { page: '2', size: '10', status: 'DONE', priority: 'LOW', q: 'справке' }, 'Заданные фильтры уходят параметрами запроса.');
      await ask({ page: 0, status: null, priority: null, q: '   ' }, { page: '0', size: '10' }, 'null и текст из одних пробелов — это «не задано».');
      await ask({ page: 0, q: ' 100% & ё ' }, { page: '0', size: '10', q: '100% & ё' }, 'Крайние пробелы не отправляются, остальные знаки доходят без искажений. Кодирование — работа HttpClient.');
    },
    one: async solution => {
      const { http, api } = await client(solution.IssueApi);
      const { value } = await outcome(api.get('ISS-004'));
      same([http.last().method, http.last().url, value?.title], ['GET', '/api/issues/ISS-004', 'Долго открывается годовой отчёт'], 'get(id) читает одну заявку.');
      await outcome(api.get('a/b c?'));
      same(http.last().request.url, '/api/issues/a%2Fb%20c%3F', 'Косая черта и вопросительный знак в номере не должны менять адрес: encodeURIComponent(id).');
    },
    write: async solution => {
      const { http, api } = await client(solution.IssueApi), draft = { title: 'Починить звонок', description: '', priority: 'LOW' };
      const created = await outcome(api.create(draft));
      same([http.last().method, http.last().url, http.last().body, created.value?.id], ['POST', '/api/issues', draft, 'ISS-033'], 'create отправляет заявку методом POST и возвращает созданную сервером.');
      const changed = await outcome(api.changeStatus('ISS-033', 'DONE'));
      same([http.last().method, http.last().url, http.last().body, changed.value?.status], ['PATCH', '/api/issues/ISS-033', { status: 'DONE' }, 'DONE'], 'changeStatus отправляет методом PATCH только статус.');
    },
    lazy: async solution => {
      const { http, api } = await client(solution.IssueApi);
      const requests = [api.list({ page: 0 }), api.get('ISS-001'), api.create({ title: 'Черновик', description: '', priority: 'LOW' }), api.changeStatus('ISS-001', 'DONE')];
      same(http.log(), [], 'Методы только описывают запрос. Если он уже ушёл, внутри сервиса есть subscribe.');
      for (const request$ of requests) { ok(typeof request$?.subscribe === 'function', 'Каждый метод возвращает Observable, полученный от HttpClient.'); await outcome(request$); }
      same(http.requests.length, 4, 'Одна подписка — один запрос.');
    },
    explain: async solution => {
      const { HttpErrorResponse } = await import('@angular/common/http'), { http, api } = await client(solution.IssueApi, { hold: true });
      const failed = async answer => { const result = outcome(api.get('ISS-001')); answer(http.last()); return solution.explain((await result).error); };
      same(await failed(request => request.offline()), 'Нет связи с сервером.', 'Статус 0: ответа не было.');
      same(await failed(request => request.fail(404, 'Заявка не найдена.')), 'Заявка не найдена.', 'Сервер объяснил причину в поле message.');
      same(await failed(request => request.answer({ status: 502, body: null })), 'Сервер ответил ошибкой 502.', 'Тела может не быть.');
      same([new HttpErrorResponse({ status: 500, error: '<html>' }), new HttpErrorResponse({ status: 500, error: { message: 5 } })].map(solution.explain), Array(2).fill('Сервер ответил ошибкой 500.'), 'message берут, только если это строка: в теле может оказаться что угодно.');
      same([new Error('x'), 'текст', undefined].map(solution.explain), Array(3).fill('Непредвиденная ошибка. Обновите страницу.'), 'Не всякая ошибка пришла от HttpClient.');
    },
  }, 'issue-api.ts', ['issue-api.ts', 'explain.ts']),
  'w9-02-ex1': component({
    countdown: async solution => {
      need(solution, 'countdown', 'DutyPanel');
      const { value, seen } = await new Promise((done, fail) => { const seen = []; solution.countdown(3, 5).subscribe({ next: left => seen.push(left), error: fail, complete: () => done({ value: 'complete', seen }) }); setTimeout(() => done({ value: 'не завершился', seen }), 300); });
      same([seen, value], [[3, 2, 1, 0], 'complete'], 'countdown(3) отдаёт 3, 2, 1, 0 и завершается.');
      const first = []; solution.countdown(2, 5).subscribe(left => first.push(left)).unsubscribe();
      same(first, [2], 'Первое число приходит сразу при подписке, а не через шаг.');
      const last = []; solution.countdown(0, 5).subscribe({ next: left => last.push(left), complete: () => last.push('complete') });
      await tick(20); same(last, [0, 'complete'], 'countdown(0) отдаёт 0 и сразу завершается.');
    },
    cold: solution => withTimers(async ({ running, wait }) => {
      const left$ = solution.countdown(5, 10); await wait(30);
      same(running.size, 0, 'Подписчиков нет, а таймер уже идёт. Создавайте его внутри функции, переданной new Observable.');
      const first = [], second = [], a = left$.subscribe(left => first.push(left)); await wait(25);
      const b = left$.subscribe(left => second.push(left));
      same([first.length > 1, second], [true, [5]], 'Второй подписчик начинает с начала: у каждого свой отсчёт.');
      a.unsubscribe(); b.unsubscribe();
      same(running.size, 0, 'После отписки таймер продолжает работать. Функция внутри new Observable должна вернуть уборку: clearInterval.');
      await Promise.race([new Promise(done => solution.countdown(1, 5).subscribe({ complete: done })), wait(200)]); await wait(5);
      same(running.size, 0, 'После завершения таймеров не остаётся.');
    }),
    'one-request': async solution => {
      const view = await panel(solution);
      same([view.text('h2'), view.text('.open')], ['Дежурство: 15', 'Открытых заявок: 15'], 'Оба места показывают число открытых заявок.');
      same(view.http.log(), ['GET /api/summary'], 'Каждый pipe async — отдельная подписка, а значит отдельный запрос. Подпишитесь один раз: toSignal.');
    },
    control: async solution => {
      const view = await panel(solution, { from: 50 });
      same([view.text('.left'), view.find('.stop').disabled], ['Отсчёт не запущен', true], 'Сначала отсчёт не запущен.');
      await view.click('.start'); same(await view.left(), 'Осталось: 50', '«Начать» запускает отсчёт с from().');
      await tick(60); ok(await view.left() !== 'Осталось: 50', 'Отсчёт идёт: число уменьшается с каждым шагом.');
      await view.click('.start');
      const seen = []; for (let step = 0; step < 6; step++) { seen.push(Number(/\d+/.exec(await view.left())?.[0])); await tick(12); }
      ok(seen[0] >= 48 && seen.every((left, index) => !index || left <= seen[index - 1]), `Повторное «Начать» начинает заново. Числа скачут, если прежний отсчёт не остановлен: ${seen.join(', ')}`);
      await view.click('.stop'); await tick(40);
      same([await view.left(), view.find('.stop').disabled], ['Отсчёт не запущен', true], '«Остановить» прекращает отсчёт и возвращает начальный текст.');
      view.destroy();
      const short = await panel(solution, { from: 2, step: 5 }); await short.click('.start'); await tick(60);
      same(await short.left(), 'Время вышло', 'В конце отсчёта время вышло.');
    },
    destroy: solution => withTimers(async ({ running, wait }) => {
      const view = await panel(solution); await wait(10);
      await view.click('.start'); await wait(30); const during = running.size;
      view.destroy(); await wait(10);
      same([during > 0, running.size], [true, 0], 'Компонента уже нет, а таймер идёт. Свяжите подписку с жизнью компонента: takeUntilDestroyed(this.destroyRef).');
    }),
  }, 'duty-panel.ts', ['countdown.ts', 'duty-panel.ts']),
  'w9-03-ex1': component({
    states: async solution => {
      need(solution, 'toLoadState', 'IssuesPage');
      const { Observable, of, throwError } = await import('rxjs'), { HttpErrorResponse } = await import('@angular/common/http');
      const seen = async request$ => { const list = []; await Promise.race([new Promise(done => solution.toLoadState(request$).subscribe({ next: state => list.push(state), error: error => { list.push(`ошибка потока: ${error.message}`); done(); }, complete: done })), tick(200)]); return list; };
      same(await seen(of(5)), [{ kind: 'loading' }, { kind: 'ready', value: 5 }], 'Успех: сначала loading, затем ready с ответом.');
      same(await seen(throwError(() => new HttpErrorResponse({ status: 503, error: { message: 'Сервер перегружен.' } }))), [{ kind: 'loading' }, { kind: 'failed', message: 'Сервер перегружен.' }], 'Отказ: loading, затем failed с текстом из explain. Сам поток ошибкой не заканчивается.');
      let running = 0;
      const source$ = new Observable(() => { running += 1; return () => { running -= 1; }; }), state$ = solution.toLoadState(source$);
      same(running, 0, 'toLoadState только описывает работу и сам не подписывается.');
      const subscription = state$.subscribe(), during = running; subscription.unsubscribe();
      same([during, running], [1, 0], 'Отписка от состояний отписывает и от запроса.');
    },
    waiting: async solution => {
      const view = await page(solution.IssuesPage), all = ['.loading', '.failed', '.empty', '.issue'];
      same([view.http.log(), await view.shown(...all)], [['GET /api/issues?page=0&size=10'], ['.loading']], 'Ответа ещё нет: на странице только .loading. «Заявок нет» — это утверждение, а мы пока не знаем.');
      await view.answer();
      same([await view.shown(...all), view.all('.issue').length, view.texts('.issue')[0]], [['.issue'], 10, 'Зависает страница со ста заявками'], 'После ответа остаются только строки.');
      await view.click('.refresh'); await view.answer({ status: 200, body: { items: [], total: 0, page: 0, size: 10 } });
      same(await view.shown(...all), ['.empty'], 'Успешный ответ без заявок — это .empty.');
    },
    failure: async solution => {
      const view = await page(solution.IssuesPage);
      for (const status of [500, 503, 502]) {
        await view.fail(status, `Причина ${status}`);
        same([await view.shown('.loading', '.failed', '.empty', '.issue'), view.text('.failed')], [['.failed'], `Причина ${status}`], 'Отказ виден человеку, ожидание закончено.');
        await view.click('.retry');
        same([view.http.waiting().length, await view.shown('.loading', '.failed')], [1, ['.loading']], 'После отказа повтор снова загружает. Если кнопка больше не работает, ошибка завершила весь поток: catchError должен стоять внутри switchMap.');
      }
      await view.answer();
      same(view.all('.issue').length, 10, 'Удачный повтор показывает заявки.');
    },
    refresh: async solution => {
      const view = await page(solution.IssuesPage);
      await view.click('.refresh'); await view.click('.refresh');
      same(states(view.http), ['cancelled', 'cancelled', 'pending'], 'Новая загрузка отменяет прежнюю, и ждём только последнюю.');
      await view.answer({ status: 200, body: { items: [{ id: '1', title: 'Свежая' }], total: 1, page: 0, size: 10 } });
      same(view.texts('.issue'), ['Свежая'], 'На странице ответ последнего запроса.');
    },
    destroy: async solution => {
      const view = await page(solution.IssuesPage); view.destroy();
      same(states(view.http), ['cancelled'], 'Страницу закрыли до ответа: запрос отменяется вместе с ней.');
    },
  }, 'issues-page.ts', ['load-state.ts', 'issues-page.ts']),
  'w9-04-ex1': component({
    pause: async solution => {
      need(solution, 'searchStates', 'SearchPage');
      const quick = await typing(solution, [[0, 'п'], [100, 'пи'], [200, 'пись'], [250, 'письмо']]);
      same(quick, { asked: ['письмо на 550 мс'], cancelled: [], seen: ['loading', 'ready письмо'] }, 'Человек набрал слово без остановки: уходит один запрос, через 300 мс после последней буквы.');
      const slow = await typing(solution, [[0, 'пи'], [1000, 'письмо']]);
      same(slow.asked, ['пи на 300 мс', 'письмо на 1300 мс'], 'После паузы новый текст ищется снова.');
    },
    same: async solution => {
      const { asked } = await typing(solution, [[0, 'отчёт'], [1000, 'отчёт '], [2000, ' отчёт'], [3000, 'отчёта'], [3050, 'отчёт']]);
      same(asked, ['отчёт на 300 мс'], 'Крайние пробелы и возврат к прежнему тексту ничего не меняют, поэтому запрос один.');
    },
    short: async solution => {
      const { asked, cancelled, seen } = await typing(solution, [[0, 'о'], [1000, 'отчёт'], [1320, '']], { отчёт: { after: 600 } });
      same([asked, cancelled, seen], [['отчёт на 1300 мс'], ['отчёт'], ['idle', 'loading', 'idle']], 'Текст стёрли, пока шёл запрос: он отменяется, на странице снова подсказка. filter здесь не подходит: он промолчит, и прежний результат останется.');
    },
    last: async solution => {
      const { cancelled, seen } = await typing(solution, [[0, 'письмо'], [400, 'отчёт']], { письмо: { after: 1000 }, отчёт: { after: 100 } });
      same([cancelled, seen], [['письмо'], ['loading', 'loading', 'ready отчёт']], 'Медленный ответ на прежний текст не должен появиться: switchMap от него отписывается.');
    },
    failure: async solution => {
      const { seen } = await typing(solution, [[0, 'сбой'], [1000, 'отчёт']], { сбой: { fail: true } });
      same(seen, ['loading', 'failed', 'loading', 'ready отчёт'], 'Отказ одного запроса не заканчивает поиск.');
    },
    page: async solution => {
      const view = await page(solution.SearchPage), all = ['.hint', '.loading', '.failed', '.total'];
      same([await view.shown(...all), view.http.log()], [['.hint'], []], 'Сначала искать нечего.');
      for (const text of ['ф', 'фо', 'форм ']) await view.type('[name=q]', text);
      await tick(200); same(view.http.log(), [], 'Пауза ещё не прошла.');
      await tick(160); same([view.http.log(), await view.shown(...all)], [['GET /api/issues?page=0&size=10&q=форм'], ['.loading']], 'Через 300 мс уходит один запрос.');
      await view.answer();
      same([await view.shown(...all), view.text('.total'), view.texts('.issue')], [['.total'], 'Найдено: 2', ['Сократить форму новой заявки', 'Проверить форму входа с телефона']], 'Ответ показан.');
      await view.type('[name=q]', 'отчёт'); await tick(340); view.destroy();
      same(states(view.http), ['answered', 'cancelled'], 'Уход со страницы отменяет запрос.');
    },
  }, 'search-page.ts', ['search.ts', 'search-page.ts']),
  'w9-05-ex1': component({
    address: async solution => {
      need(solution, 'IssuesPage', 'routes');
      for (const [url, expected, message] of [
        ['/issues', '/api/issues?page=0&size=10', 'Пустой адрес — первая страница без фильтра.'],
        ['/issues?status=DONE&page=1', '/api/issues?page=0&size=10&status=DONE', 'Статус из адреса уходит в запрос.'],
        ['/issues?page=3', '/api/issues?page=2&size=10', 'В адресе страницы считаются с единицы, на сервере — с нуля.'],
        ...['0', '-2', '1.5', 'x', ''].map(page => [`/issues?page=${page}`, '/api/issues?page=0&size=10', `page=${page} — не номер страницы: берём первую.`]),
        ['/issues?status=НЕТ', '/api/issues?page=0&size=10', 'Неизвестный статус серверу не отправляют: он ответит 400.'],
      ]) { const view = await queue(solution, url); same(view.http.log(), [`GET ${expected}`], message); }
      const view = await queue(solution, '/issues?status=DONE'); same(view.find('[name=status]').value, 'DONE', 'Поле показывает статус из адреса.');
    },
    pager: async solution => {
      const at = async (url, body) => { const view = await queue(solution, url); await view.answer(body); return [view.texts('.pages'), view.hrefs('.prev'), view.hrefs('.next')]; };
      same(await at('/issues'), [['Страница 1 из 4'], [], ['/issues?page=2']], '32 заявки по 10 — четыре страницы. На первой нет ссылки назад.');
      same(await at('/issues?status=OPEN&page=2'), [['Страница 2 из 2'], ['/issues?status=OPEN'], []], 'Статус в ссылках сохраняется, первая страница в адрес не пишется, с последней нет ссылки вперёд.');
      same(await at('/issues?status=OPEN'), [['Страница 1 из 2'], [], ['/issues?status=OPEN&page=2']], 'Ссылка вперёд тоже сохраняет статус.');
      same(await at('/issues?page=2', { status: 200, body: { items: [], total: 20, page: 1, size: 10 } }), [['Страница 2 из 2'], ['/issues'], []], '20 заявок — ровно две страницы.');
      same(await at('/issues', { status: 200, body: { items: [], total: 0, page: 0, size: 10 } }), [['Страница 1 из 1'], [], []], 'Без заявок страница всё равно одна.');
    },
    beyond: async solution => {
      const view = await queue(solution, '/issues?status=OPEN&page=9'); await view.answer();
      same([view.texts('.pages'), view.hrefs('.last')], [[], ['/issues?status=OPEN&page=2']], 'Номер больше последнего: вместо ссылок .no-page и ссылка .last на последнюю страницу.');
    },
    choose: async solution => {
      const view = await queue(solution, '/issues?page=3&from=mail'); await view.answer();
      await view.type('[name=status]', 'OPEN');
      same([view.url(), view.http.log().at(-1)], ['/issues?from=mail&status=OPEN', 'GET /api/issues?page=0&size=10&status=OPEN'], 'Новый статус меняет адрес и возвращает на первую страницу. Чужой параметр остаётся.');
      await view.type('[name=status]', ''); same(view.url(), '/issues?from=mail', '«Любой» убирает статус из адреса.');
    },
    states: async solution => {
      const view = await queue(solution, '/issues');
      same(await view.shown('.loading', '.issue', '.pages'), ['.loading'], 'Пока ждём ответа, на странице только .loading.');
      await view.go('/issues?page=2'); await view.go('/issues?page=3');
      same(states(view.http), ['cancelled', 'cancelled', 'pending'], 'Новый адрес отменяет прежний запрос.');
      await view.fail(503, 'Сервер перегружен.'); same([await view.shown('.loading', '.failed', '.issue'), view.text('.failed')], [['.failed'], 'Сервер перегружен.'], 'Отказ показан.');
      await view.go('/issues?page=4'); await view.answer();
      same([await view.shown('.failed'), view.all('.issue').length], [[], 2], 'После отказа следующая страница открывается.');
    },
    ...specSuite({
      exercise: 'w9-05-ex1', spec: 'issues-page.spec.ts', minimum: 6,
      broken: {
        page: ['номер страницы сервер считает с нуля.', 'issues-page.ts', 'page: this.number() - 1', 'page: this.number()'],
        status: ['статус из адреса уходит в запрос.', 'issues-page.ts', ', status: STATUSES.find(status => status === this.status()) }', ' }'],
        unknown: ['непонятный статус серверу не отправляется.', 'issues-page.ts', 'STATUSES.find(status => status === this.status())', 'this.status() as IssueStatus | undefined'],
        pages: ['число страниц округляется вверх.', 'issues-page.ts', 'Math.ceil(total / 10)', 'Math.round(total / 10)'],
        reset: ['смена статуса возвращает на первую страницу.', 'issues-page.ts', '{ status: status || null, page: null }', '{ status: status || null }'],
        failed: ['причина отказа показана человеку.', 'issues-page.ts', '{{ current.message }}', 'Ничего не найдено'],
      },
    }),
  }, 'issues-page.ts', ['issues-page.ts', 'issues-page.spec.ts'], { library: ['routes.ts'], timeoutMs: 60000 }),
  'w9-workshop-ex1': component({
    list: async solution => {
      need(solution, 'App', 'appConfig');
      const view = await tracker(solution, '/issues'), all = ['.loading', '.failed', '.empty', '.issue-row', '.pages'];
      same([view.asked(), await view.shown(...all), view.text('.open-count')], [[{ page: '0', size: '10' }], ['.loading'], 'Открыто: —'], 'При открытии уходит один запрос списка. Пока ответа нет, на странице .loading, а в рамке «Открыто: —».');
      await view.answer('/api/issues');
      same([await view.shown(...all), view.ids().length, view.text('.found'), view.texts('.pages')], [['.issue-row', '.pages'], 10, '32 заявки', ['Страница 1 из 4']], 'Список и числа берутся из ответа: .found показывает total, а не число строк.');
      await view.answer('/api/summary');
      same(view.text('.open-count'), 'Открыто: 15', 'Число открытых даёт GET /api/summary: на странице лишь часть заявок.');
      const poor = await tracker(solution, '/issues'); await poor.fail('/api/summary', 500, 'Сбой.'); await poor.answer('/api/issues');
      same([poor.text('.open-count'), poor.ids().length], ['Открыто: —', 10], 'Счётчик не ответил, а список работает: их отказы не связаны.');
    },
    address: async solution => {
      for (const [url, expected, message] of [
        ['/issues?status=OPEN&priority=HIGH&q=письмо&sort=title&page=2', { page: '1', size: '10', status: 'OPEN', priority: 'HIGH', q: 'письмо', sort: 'title' }, 'Отбор, порядок и страница из адреса уходят в запрос. Страницу человек считает с единицы, сервер — с нуля.'],
        ['/issues?status=НЕТ&priority=1&sort=random&page=0', { page: '0', size: '10' }, 'Непонятные значения серверу не отправляют: на них он отвечает 400.'],
        ['/issues?q=%20%20&page=1.5', { page: '0', size: '10' }, 'Пробелы — не поиск, а 1.5 — не номер страницы.'],
      ]) { const view = await tracker(solution, url); same(view.asked(), [expected], message); }
      const view = await tracker(solution, '/issues?status=DONE&sort=priority');
      same([view.field('status').value, view.field('sort').value], ['DONE', 'priority'], 'Поля показывают то, что в адресе.');
    },
    pages: async solution => {
      const at = async (url, body) => { const view = await tracker(solution, url); await view.answer('/api/issues', body); return [view.texts('.pages'), view.hrefs('.prev'), view.hrefs('.next')]; };
      same(await at('/issues?page=2&status=OPEN'), [['Страница 2 из 2'], ['/issues?status=OPEN'], []], 'Назад — ссылка с тем же отбором. Первая страница в адрес не пишется, с последней дальше не уйти.');
      same(await at('/issues'), [['Страница 1 из 4'], [], ['/issues?page=2']], 'На первой странице есть только ссылка вперёд.');
      const beyond = await tracker(solution, '/issues?page=9'); await beyond.answer('/api/issues');
      same([await beyond.shown('.pages', '.empty', '.no-page'), beyond.hrefs('.last')], [['.no-page'], ['/issues?page=4']], 'Страницы 9 нет, но заявки есть: .no-page и ссылка .last на последнюю.');
      for (const [name, value, expected] of [['status', 'OPEN', { status: 'OPEN' }], ['priority', 'LOW', { priority: 'LOW' }], ['sort', 'title', { sort: 'title' }]]) {
        const view = await tracker(solution, '/issues?page=3'); await view.answer('/api/issues');
        await view.type(`[name=${name}]`, value);
        same([view.parameters(), view.asked().at(-1)], [expected, { page: '0', size: '10', ...expected }], `Новое значение ${name} — другой список, поэтому снова первая страница.`);
      }
    },
    search: async solution => {
      const view = await tracker(solution, '/issues/ISS-002');
      await view.go('/issues?page=2'); await view.answer('/api/issues');
      for (const text of ['ф', 'фо', 'форм ']) { await view.type('[name=q]', text); await tick(40); }
      same([view.asked().length, view.parameters()], [1, { page: '2' }], 'Человек ещё печатает: ни адрес, ни запрос не меняются.');
      await tick(330); await view.stable();
      same([view.asked().slice(1), view.parameters(), view.field('q').value], [[{ page: '0', size: '10', q: 'форм' }], { q: 'форм ' }, 'форм '], 'Через 300 мс после последней буквы уходит один запрос с первой страницы. В поле и в адресе остаётся набранный текст.');
      await view.back();
      same(decodeURI(view.url()), '/issues/ISS-002', 'Кнопка «Назад» возвращает на прошлую страницу, а не к прошлому тексту: replaceUrl.');
      const none = await tracker(solution, '/issues?q=такого нет&status=OPEN'); await none.answer('/api/issues');
      same(await none.shown('.empty', '.pages', '.no-page', '.failed'), ['.empty'], 'Ничего не найдено — .empty.');
      await none.click('.empty .reset');
      same([none.url(), none.asked().at(-1), none.field('q').value], ['/issues', { page: '0', size: '10' }, ''], 'Кнопка .reset снимает весь отбор и очищает поле.');
      await none.type('[name=q]', 'отчёт'); await none.go('/issues/ISS-006'); await tick(330); await none.stable();
      same(decodeURI(none.url()), '/issues/ISS-006', 'Заявку открыли раньше, чем прошла пауза поиска. Запоздавший поиск изменил адрес чужой страницы: подписка должна закончиться вместе со списком.');
    },
    failure: async solution => {
      const view = await tracker(solution, '/issues?status=DONE');
      await view.fail('/api/issues', 503, 'Сервер перегружен.');
      same([await view.shown('.loading', '.failed', '.empty', '.issue-row', '.pages'), view.text('.failed').includes('Сервер перегружен.')], [['.failed'], true], 'Отказ показан вместе с причиной, и это не «ничего не найдено».');
      await view.click('.failed .retry');
      same([await view.shown('.loading', '.failed'), view.asked()], [['.loading'], Array(2).fill({ page: '0', size: '10', status: 'DONE' })], '«Повторить» отправляет тот же запрос ещё раз.');
      await view.answer('/api/issues'); same([view.all('.issue-row').length, await view.shown('.failed')], [10, []], 'Удачный повтор показывает список.');
      await view.go('/issues?page=2'); await view.go('/issues?page=3');
      same(view.http.requests.filter(entry => entry.path === '/api/issues').map(entry => entry.state), ['answered', 'answered', 'cancelled', 'pending'], 'Новый адрес отменяет прежний запрос.');
    },
    detail: async solution => {
      const view = await tracker(solution, '/issues/ISS-004?status=OPEN'), all = ['.loading', '.failed', '.description', '.meta'], path = '/api/issues/ISS-004';
      same([await view.shown(...all), document.title], [['.loading'], 'Заявка ISS-004'], 'Заявка загружается отдельным запросом.');
      await view.fail(path, 500, 'Сбой на сервере.');
      same([await view.shown(...all), view.text('.failed').includes('Сбой на сервере.'), view.text('main').includes('не найдена')], [['.failed'], true, false], 'Отказ сервера не означает, что заявки нет.');
      await view.click('.failed .retry'); await view.answer(path);
      same([await view.shown(...all), view.texts('h1'), view.text('main').includes('Отчёт за год открывается около минуты.')], [['.description', '.meta'], ['Долго открывается годовой отчёт'], true], 'После удачного повтора видна заявка.');
      await view.go('/issues/ISS-404'); await view.answer('/api/issues/ISS-404');
      same([await view.shown('.failed', '.loading'), view.text('main').includes('ISS-404 не найдена'), view.all('.back').length], [[], true, 1], 'Ответ 404 — это «Заявка ISS-404 не найдена», а не отказ с кнопкой «Повторить».');
    },
    write: async solution => {
      const path = '/api/issues/ISS-004', view = await tracker(solution, '/issues/ISS-004'); await view.answer(path); await view.answer('/api/summary');
      const disabled = () => view.all('.actions button').map(button => button.disabled);
      same([view.text('.meta .status'), disabled()], ['В работе', [false, true, false]], 'Текущий статус выбрать нельзя.');
      await view.press('Закрыта');
      const request = view.http.last();
      same([request.method, request.path, request.body], ['PATCH', path, { status: 'DONE' }], 'Статус меняет PATCH: отправляется только он.');
      same([disabled(), view.text('.meta .status')], [[true, true, true], 'В работе'], 'Пока сервер не ответил, кнопки отключены, а статус прежний.');
      await view.fail(path, 503, 'Сервер перегружен.');
      same([view.text('.meta .status'), disabled(), view.text('.problem').includes('Сервер перегружен.')], ['В работе', [false, true, false], true], 'Отказ: статус прежний, кнопки снова доступны, причина в .problem.');
      await view.press('Открыта');
      same(await view.shown('.problem'), [], 'Новая попытка убирает прежнюю причину.');
      await view.answer(path);
      same([view.text('.meta .status'), disabled()], ['Открыта', [true, false, false]], 'Статус берётся из ответа сервера.');
      await view.answer('/api/summary');
      same(view.text('.open-count'), 'Открыто: 16', 'После записи счётчик спрашивают заново.');
      await view.press('В работе'); await view.click('.back'); await view.answer(path);
      same(view.http.log().filter(line => line === 'GET /api/summary').length, 3, 'Человек ушёл к списку, не дождавшись ответа. Запись не отменяется, и счётчик о ней узнаёт.');
    },
    keep: async solution => {
      const view = await tracker(solution, '/issues'); await view.answer('/api/issues');
      const before = view.ids(), busy = () => view.all('.issue-list').map(list => list.getAttribute('aria-busy') === 'true');
      same(busy(), [false], 'Загрузка закончена: aria-busy="true" на .issue-list нет.');
      await view.go('/issues?page=2');
      same([view.ids(), await view.shown('.loading'), busy()], [before, [], [true]], 'Пока грузится следующая страница, прежние строки остаются, а .issue-list получает aria-busy="true".');
      await view.answer('/api/issues'); ok(view.ids()[0] !== before[0] && !busy()[0], 'Пришёл ответ: строки новые, aria-busy снят.');
      await view.go('/issues?page=3'); await view.fail('/api/issues', 500, 'Сбой.');
      same(await view.shown('.failed', '.issue-row'), ['.failed'], 'После отказа старые строки не показывают: они не относятся к этому адресу.');
    },
  }, 'src/app/app.config.ts', ['app.html', 'issue.service.ts', 'issue-query.ts', 'issues-list.ts', 'issues-list.html', 'issue-detail.ts', 'issue-detail.html', 'models.ts', 'issue-query.spec.ts'].map(file => `src/app/${file}`), {
    library: ['src/app/app.ts'], startFrom: 'w8-workshop-ex1', creates: ['explain.ts', 'load-state.ts', 'issues-list.spec.ts'].map(file => `src/app/${file}`),
  }),
};
