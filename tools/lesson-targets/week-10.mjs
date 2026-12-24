import { frozen, need, ok, same, tick } from './define.mjs';
import { component, host, members, openApp, service, visit } from './render.mjs';
import { listen, outcome, play, withTimers } from './rx.mjs';
import { server } from './server.mjs';

/** The learner's service with the teaching server behind HttpClient; the check answers the requests. */
async function client(token, options = { hold: true }) {
  // Without provideHttpClient() Angular 21 has HttpClient, but not the CSRF header.
  const http = await server(options), { provideHttpClient } = await import('@angular/common/http');
  return { http, api: await service(token, provideHttpClient(), ...http.providers) };
}
/** One or more message lists on a page: `<toast-list [time]="…" />`. */
async function toasts(solution, template, fields = {}) {
  const view = await host(template, { imports: [solution.ToastList], fields });
  const { TestBed } = await import('@angular/core/testing'), notifications = TestBed.inject(solution.Notifications);
  return Object.assign(view, { notifications, seen: async (selector = '.toast') => { await view.stable(); return view.texts(`${selector} .text`); }, async say(...message) { notifications.say(...message); await view.stable(); } });
}

/** HttpClient with the learner's interceptors between it and the teaching server. */
async function chain(solution, options = { hold: true }) {
  need(solution, 'interceptors', 'Busy', 'BACKGROUND', 'RETRY_DELAY');
  const { HttpClient, provideHttpClient, withInterceptors } = await import('@angular/common/http'), { TestBed } = await import('@angular/core/testing'), http = await server(options);
  const client = await service(HttpClient, provideHttpClient(withInterceptors([...solution.interceptors])), { provide: solution.RETRY_DELAY, useValue: 20 }, ...http.providers);
  return { http, client, busy: TestBed.inject(solution.Busy), ids: () => http.requests.map(({ headers }) => headers['x-request-id']) };
}

/** The learner's session, or the ready pages at an address with the learner's guard, interceptor and login page. The check answers the requests. */
async function sessionOnly(solution, options = {}) {
  need(solution, 'Session');
  const { http, api } = await client(solution.Session, { hold: true, ...options }); members(api, 'user', 'isAdmin', 'restore', 'signIn', 'signOut', 'expire');
  return { http, session: api, sent: () => http.log().filter(line => line.includes('/api/session')) };
}
async function withLogin(solution, url, options = {}) {
  need(solution, 'Session', 'signedIn', 'sessionExpired', 'LoginPage');
  const { provideHttpClient, withInterceptors } = await import('@angular/common/http'), http = await server({ hold: true, ...options });
  return talking(solution, http, await visit(solution.routes, url, { wait: false, providers: [provideHttpClient(withInterceptors([solution.sessionExpired])), ...http.providers] }));
}
/** A page whose requests the check answers one by one. */
function talking(solution, http, view) {
  // A navigation may still be waiting for an answer, so the page does not have to become stable.
  const settle = async () => { await tick(5); await Promise.race([view.stable(), tick(60)]); };
  const waiting = (method, path) => http.requests.find(entry => entry.state === 'pending' && entry.method === method && entry.path === path);
  return Object.assign(view, {
    http, settle, session: view.inject(solution.Session), address: () => decodeURIComponent(view.url()),
    /** Answers the oldest waiting request of this kind; `given` is the refusal, if any. */
    async reply(method, path, ...given) {
      const entry = waiting(method, path);
      if (!entry) throw new Error(`Ожидался запрос ${method} ${path}. Отправлено: ${http.log().join(', ') || 'ничего'}.`);
      if (given.length) entry.fail(...given); else entry.answer();
      await settle(); return entry;
    },
    async enter(login, password) { await view.type('[name=login]', login); await view.type('[name=password]', password); await view.click('form button'); },
  });
}

/** A file for the learner's FormData. The page and its FormData come from jsdom, so the file does too. */
const paper = (name, size = 1000, type = 'text/plain') => new window.File([new Uint8Array(size)], name, { type });
/** Acts like a person who chose a file, or closed the window without choosing. */
async function pick(view, file) {
  const picker = view.find('input[type=file]'), files = file ? [file] : [];
  Object.defineProperty(picker, 'files', { configurable: true, value: Object.assign(files, { item: index => files[index] ?? null }) });
  picker.dispatchEvent(new Event('change', { bubbles: true })); await view.stable();
}
/** <upload-file> with the teaching server. `choose` acts like a person who picked a file; `resets` counts how often the field was emptied. */
async function uploading(solution, options = {}) {
  need(solution, 'Files', 'UploadFile', 'problemWith');
  const { provideHttpClient } = await import('@angular/common/http'), http = await server({ hold: true, login: 'olga', ...options }), done = [];
  const view = await host('<upload-file (uploaded)="done.push($event)" />', { imports: [solution.UploadFile], fields: { done }, providers: [provideHttpClient(), ...http.providers] });
  const picker = view.find('input[type=file]'); let resets = 0;
  Object.defineProperty(picker, 'value', { configurable: true, get: () => 'C:\\fakepath\\file', set: value => { if (value === '') resets += 1; } });
  return Object.assign(view, {
    http, done, resets: () => resets, choose: file => pick(view, file),
    async reply(action) { action(http.last()); await tick(2); await view.stable(); },
    sees: () => view.texts('p').join(' | '),
  });
}

/** The learner's whole cabinet: the address, the frame and all requests. */
async function cabinet(solution, url = '/cabinet', { login, files = [], ...options } = {}) {
  need(solution, 'config', 'Preview', 'RETRY_DELAY');
  const http = await server({ hold: true, login, ...options });
  files.forEach((name, index) => http.model.files.set(`FILE-10${index + 1}`, { id: `FILE-10${index + 1}`, name, type: 'text/plain', size: 10, createdAt: '2026-01-01T00:00:00Z', content: new Blob(['1234567890']) }));
  const view = talking(solution, http, await openApp(solution.Preview, solution.config, url, { wait: false, providers: [{ provide: solution.RETRY_DELAY, useValue: 20 }, ...http.providers] }));
  Object.assign(view, {
    waits: () => http.waiting().map(({ method, path }) => `${method} ${path}`).sort(), names: () => view.texts('files-block .name'),
    toasts: (selector = '.toast') => view.texts(`${selector} .text`), sees: (block, ...states) => states.filter(state => view.all(`${block} ${state}`).length),
    row: name => view.all('files-block .file').find(row => row.textContent.includes(name)) ?? (() => { throw new Error(`В списке нет файла ${name}. Сейчас: ${view.names().join(', ') || 'пусто'}.`); })(),
  });
  if (login) await view.reply('GET', '/api/session');
  return view;
}
const LOADS = ['GET /api/files', 'GET /api/summary'];

export const week10 = {
  'w10-01-ex1': component({
    event: async solution => {
      need(solution, 'Notifications', 'ToastList', 'SummaryStore');
      const notifications = members(await service(solution.Notifications), 'say'), early = listen(notifications.messages$);
      notifications.say('Сохранено'); const late = listen(notifications.messages$); notifications.say('Не вышло', 'problem');
      const short = ({ kind, text }) => `${kind} ${text}`;
      same([early.values.map(short), late.values.map(short)], [['info Сохранено', 'problem Не вышло'], ['problem Не вышло']], 'Сообщение получают все, кто слушает сейчас. Опоздавший прежних не видит: это событие, а не состояние.');
      same(new Set(early.values.map(({ id }) => id)).size, 2, 'У каждого сообщения свой id: по нему список находит, что убрать.');
      ok(typeof notifications.messages$.next !== 'function', 'Любой может отправить сообщение в обход say: messages$ — это сам Subject. Оставьте его закрытым и отдавайте asObservable().');
    },
    toasts: async solution => {
      const view = await toasts(solution, '<toast-list [time]="120" />');
      same(await view.seen(), [], 'Сначала сообщений нет.');
      await view.say('Первое'); await tick(60); await view.say('Второе', 'problem');
      same([await view.seen(), view.texts('.problem .text')], [['Первое', 'Второе'], ['Второе']], 'Сообщения встают в список по порядку, неудача отмечена классом problem.');
      await tick(85); same(await view.seen(), ['Второе'], 'Каждое исчезает через time() мс после своего появления.');
      await tick(70); same(await view.seen(), [], 'Последнее тоже исчезает.');
      await view.say('Третье'); await view.say('Четвёртое'); await view.click('.close');
      same(await view.seen(), ['Четвёртое'], 'Крестик убирает своё сообщение раньше.');
    },
    late: async solution => {
      const { core } = await import('./render.mjs').then(({ testing }) => testing()), second = core.signal(false);
      const view = await toasts(solution, '<toast-list class="a" [time]="1000" />@if (second()) { <toast-list class="b" [time]="1000" /> }', { second });
      await view.say('До'); second.set(true); await view.stable();
      same(await view.seen('.b'), [], 'Список появился позже и прежних сообщений не показывает.');
      await view.say('После'); same([await view.seen('.a'), await view.seen('.b')], [['До', 'После'], ['После']], 'Новое сообщение видят оба списка.');
    },
    destroy: solution => withTimers(async ({ running, wait }) => {
      const { Observable } = await import('rxjs'); let listening = 0;
      const messages$ = new Observable(() => { listening += 1; return () => { listening -= 1; }; });
      const list = await host('<toast-list />', { imports: [solution.ToastList], providers: [{ provide: solution.Notifications, useValue: { messages$ } }] }), once = listening;
      list.destroy(); same([once, listening], [1, 0], 'Списка на странице нет, а подписка на сообщения осталась.');
      const view = await toasts(solution, '<toast-list [time]="5000" />'), before = running.size;
      await view.say('Одно'); await wait(5); const during = running.size;
      view.destroy(); view.notifications.say('В пустоту'); await wait(5);
      same([during > before, running.size], [true, before], 'Списка на странице нет, а его таймеры ещё идут. Каждый таймер тоже должен закончиться вместе с компонентом.');
    }),
    shared: async solution => {
      const { http, api } = await client(solution.SummaryStore); members(api, 'refresh');
      const kinds = state => state.kind === 'ready' ? `открыто ${state.value.OPEN}` : state.kind;
      same(http.log(), [], 'Пока числа никому не нужны, запроса нет.');
      const first = listen(api.summary$, kinds), second = listen(api.summary$, kinds);
      same(http.log(), ['GET /api/summary'], 'Подписчиков двое, запрос один: shareReplay.');
      http.last().answer(); const late = listen(api.summary$, kinds);
      same([first.values, second.values, late.values, http.requests.length], [['loading', 'открыто 15'], ['loading', 'открыто 15'], ['открыто 15'], 1], 'Опоздавший сразу получает последнее состояние, и нового запроса для этого не нужно.');
      api.refresh(); http.last().answer({ status: 200, body: { OPEN: 3, IN_PROGRESS: 0, DONE: 0 } });
      same([http.requests.length, first.values.slice(2), late.values.slice(1)], [2, ['loading', 'открыто 3'], ['loading', 'открыто 3']], 'refresh() загружает заново один раз, и новое число видят все.');
    },
    failure: async solution => {
      const { http, api } = await client(solution.SummaryStore), first = listen(api.summary$, state => state.kind);
      http.last().fail(503, 'Сервер перегружен.'); api.refresh();
      same([first.values, http.waiting().length], [['loading', 'failed', 'loading'], 1], 'После отказа обновление снова загружает: ошибка не должна закончить поток.');
      http.last().answer(); same(first.values.at(-1), 'ready', 'Удачное обновление показано.');
    },
    leave: async solution => {
      const { http, api } = await client(solution.SummaryStore), first = listen(api.summary$), second = listen(api.summary$);
      first.unsubscribe(); same(http.last().state, 'pending', 'Один подписчик ушёл, но второй ещё ждёт ответа.');
      second.unsubscribe(); same(http.last().state, 'cancelled', 'Ушли все: ответ никому не нужен, запрос отменяется. За это отвечает refCount: true.');
      const again = listen(api.summary$, state => state.kind); http.last().answer();
      same([again.values, http.requests.length], [['loading', 'ready'], 2], 'Вернулись — загружаем снова.');
    },
  }, 'summary-store.ts', ['notifications.ts', 'toast-list.ts', 'summary-store.ts']),
  'w10-02-ex1': component({
    page: async solution => {
      need(solution, 'loadIssuePage', 'visibleIssues', 'exportRequests', 'saveOnClick', 'saveInOrder');
      const issue = { id: '7', title: 'Вход', authorId: 'olga' }, asked = [];
      const open = answers => play(({ request }) => solution.loadIssuePage('7', {
        issue: id => { asked.push(id); return request('заявка', 30, answers.issue ?? issue); }, author: id => { asked.push(id); return request('автор', 20, answers.author ?? { id, name: 'Ольга' }); },
        comments: id => { asked.push(id); return request('комментарии', 40, answers.comments ?? ['Проверяю']); },
      }));
      const { requests, seen } = await open({});
      same(requests.toSorted(), ['→ заявка 0', '→ комментарии 0', '← заявка 30', '→ автор 30', '← комментарии 40', '← автор 50'].toSorted(), 'Заявка и комментарии запрашиваются сразу, автор — когда заявка пришла. Каждый запрос один раз. Число после имени — миллисекунда.');
      same([asked.toSorted(), seen[0]], [['7', '7', 'olga'], [50, { issue, author: { id: 'olga', name: 'Ольга' }, comments: ['Проверяю'] }]], 'Результат приходит одним значением, когда готово всё. Автора ищут по authorId.');
      same((await open({ author: new Error('сбой') })).values[0], { issue, author: null, comments: ['Проверяю'] }, 'Автор не загрузился: страница открывается без него.');
      same((await open({ comments: new Error('сбой') })).values[0], { issue, author: { id: 'olga', name: 'Ольга' }, comments: null }, 'Комментарии не загрузились: страница открывается без них.');
      const failed = await open({ issue: new Error('нет заявки') });
      same([failed.values, failed.requests.filter(line => /автор|×/.test(line))], [['ошибка потока: нет заявки'], ['× комментарии 30']], 'Без заявки страницы нет: ошибка выходит наружу, остальные запросы отменяются.');
    },
    visible: async solution => {
      const issues = frozen(['Не приходит письмо', 'Долгий отчёт', 'ПИСЬМО с пустой темой'].map((title, index) => ({ id: String(index + 1), title, authorId: 'ivan' })));
      const { seen } = await play(({ at }) => solution.visibleIssues(at([10, issues]), at([100, ' письм']), at([200, new Set(['3'])])));
      same(seen.map(([ms, value]) => [ms, Array.isArray(value) ? value.map(({ id }) => id).join('') : value]).filter(([, value]) => value !== 'конец'), [[10, '123'], [100, '13'], [200, '31']], 'Список появляется вместе с заявками, хотя ни текста, ни отметок ещё нет. Затем меняется с каждым из них.');
    },
    export: async solution => {
      const { seen } = await play(({ at }) => solution.exportRequests(at([50, 'click'], [150, 'click']), at([0, 'все'], [100, 'открытые'])));
      same(seen.filter(([, value]) => value !== 'конец'), [[50, 'все'], [150, 'открытые']], 'Выгружает только нажатие, и каждый раз с фильтром, который действует сейчас.');
    },
    click: async solution => {
      let calls = 0;
      const { requests, seen } = await play(({ at, request }) => solution.saveOnClick(at([0, 1], [10, 1], [60, 1], [100, 1]), () => { calls += 1; return request('запись', calls === 1 ? 50 : 30, calls === 1 ? new Error('сбой') : 'готово'); }));
      same(requests, ['→ запись 0', '← запись 50', '→ запись 60', '← запись 90', '→ запись 100', '← запись 130'], 'Нажатия на 0, 10, 60 и 100 мс, первая запись длится 50. Второе нажатие приходит во время записи и пропускается, прежняя запись не отменяется.');
      same(seen.filter(([, value]) => value !== 'конец'), [[0, 'saving'], [50, 'failed'], [60, 'saving'], [90, 'saved'], [100, 'saving'], [130, 'saved']], 'Каждая запись сообщает saving, затем saved или failed. После отказа кнопка работает дальше.');
    },
    order: async solution => {
      const { requests, seen } = await play(({ at, request }) => solution.saveInOrder(at([0, 'а'], [10, 'б'], [20, 'в']), change => request(change, 50, change === 'б' ? new Error('сбой') : 'готово')));
      same(requests, ['→ а 0', '← а 50', '→ б 50', '← б 100', '→ в 100', '← в 150'], 'Следующая правка ждёт окончания предыдущей. Ни одна не потеряна и не отменена.');
      same(seen.filter(([, value]) => value !== 'конец'), [[50, { change: 'а', saved: true }], [100, { change: 'б', saved: false }], [150, { change: 'в', saved: true }]], 'О каждой правке сообщают исход. Отказ одной не останавливает очередь.');
    },
  }, 'streams.ts'),
  'w10-03-ex1': component({
    header: async solution => {
      const { http, client, ids } = await chain(solution);
      client.get('/api/issues').subscribe(); client.post('/api/issues', { title: 'Новая' }).subscribe(); client.get('/api/issues').subscribe();
      ok(ids().every(id => typeof id === 'string' && id.length > 5), `У каждого запроса на /api/ есть заголовок X-Request-Id. Сейчас: ${ids().map(id => id ?? 'нет').join(', ')}.`);
      same(new Set(ids()).size, 3, 'Номера не повторяются: иначе запрос в журнале не найти.');
      same([http.requests[1].method, http.requests[1].body], ['POST', { title: 'Новая' }], 'Остальное в запросе не меняется: clone с setHeaders.');
      client.get('https://maps.example.com/api/tiles').subscribe(); client.get('assets/logo.svg').subscribe();
      same(ids().slice(3), [undefined, undefined], 'Чужому серверу и файлам страницы наши заголовки не отправляют.');
    },
    retry: async solution => {
      const { http, client } = await chain(solution), result = outcome(client.get('/api/issues/ISS-001'));
      http.last().fail(503, 'Перегружен.'); same(http.requests.length, 1, 'Повтор начинается не сразу: сервер просил подождать.');
      await tick(35); same(http.requests.length, 2, 'Через RETRY_DELAY мс чтение повторяется.');
      http.last().fail(503, 'Перегружен.'); await tick(28); same(http.requests.length, 2, 'Вторая пауза вдвое дольше первой.');
      await tick(35); same(http.requests.length, 3, 'После второй паузы — ещё одна попытка.');
      http.last().answer(); same((await result).value?.id, 'ISS-001', 'Удачная попытка отдаёт обычный ответ, будто отказов не было.');
    },
    limit: async solution => {
      const { http, client } = await chain(solution), result = outcome(client.get('/api/issues'));
      for (let attempt = 0; attempt < 3; attempt++) { http.last().fail(503, 'Перегружен.'); await tick(60); }
      const settled = answer => Promise.race([answer, tick(20).then(() => ({ error: { status: 'ответа нет' } }))]);
      same([http.requests.length, (await settled(result)).error?.status], [3, 503], 'Всего три попытки, затем ошибка доходит до того, кто спрашивал.');
      for (const [send, status, message] of [[() => client.get('/api/issues/ISS-404'), 404, 'Ответ 404 повторять незачем: он не изменится.'], [() => client.get('/api/issues'), 500, 'Повторяют только 503.'], [() => client.post('/api/issues', {}), 503, 'Запись не повторяют: сервер мог успеть её выполнить, и заявок станет две.'], [() => client.patch('/api/issues/ISS-001', {}), 503, 'Запись не повторяют.']]) {
        const before = http.requests.length, answer = outcome(send()); http.last().fail(status, 'Отказ.'); await tick(70);
        same([http.requests.length - before, (await settled(answer)).error?.status], [1, status], message);
      }
    },
    busy: async solution => {
      const { http, client, busy } = await chain(solution); same(busy.active(), false, 'Запросов нет.');
      const first = client.get('/api/issues').subscribe(), second = outcome(client.get('/api/summary')), third = outcome(client.get('/api/issues/ISS-404'));
      const [one, two, three] = http.requests; const seen = [busy.active()];
      first.unsubscribe(); seen.push(busy.active()); two.answer(); await second; seen.push(busy.active()); three.answer(); await third; seen.push(busy.active());
      same([one.state, seen], ['cancelled', [true, true, true, false]], 'Три запроса: первый отменили, второй удался, третий отказал. Ждём, пока закончится последний, и ни один исход не забыт: finalize.');
    },
    background: async solution => {
      const { HttpContext } = await import('@angular/common/http'), { client, busy, http } = await chain(solution);
      client.get('/api/summary', { context: new HttpContext().set(solution.BACKGROUND, true) }).subscribe();
      same([busy.active(), http.requests.length], [false, 1], 'Запрос с BACKGROUND уходит, но человек его не ждёт.');
      http.last().answer(); client.get('/api/issues').subscribe(); same(busy.active(), true, 'Фоновый запрос не должен испортить счёт: сколько начали, столько и закончили.');
    },
    order: async solution => {
      const { http, client, busy, ids } = await chain(solution), result = outcome(client.get('/api/issues')); let pauses = 0;
      http.last().fail(503, 'Перегружен.'); pauses += busy.active(); await tick(35); http.last().fail(503, 'Перегружен.'); pauses += busy.active(); await tick(60); http.last().answer(); await result;
      same([pauses, busy.active()], [2, false], 'Между попытками человек всё ещё ждёт: индикатор не должен гаснуть и загораться снова. Проверьте порядок списка.');
      same(new Set(ids()).size, 1, 'Три попытки одного запроса — один номер в журнале.');
    },
  }, 'interceptors.ts', ['busy.ts', 'request-id.ts', 'retry-reads.ts', 'interceptors.ts']),
  'w10-04-ex1': component({
    restore: async solution => {
      const { http, session, sent } = await sessionOnly(solution, { login: 'olga' }), first = outcome(session.restore()), second = outcome(session.restore());
      same(sent(), ['GET /api/session'], 'Ответа ждут двое, а запрос один.');
      http.last().answer();
      same([(await first).value?.name, (await second).value?.name, session.user()?.name], ['Ольга Климова', 'Ольга Климова', 'Ольга Климова'], 'Сервер узнал Ольгу: оба получили ответ, и user() его помнит.');
      same([(await outcome(session.restore())).value?.name, sent().length], ['Ольга Климова', 1], 'Ответ уже есть: спрашивать снова незачем.');
    },
    nobody: async solution => {
      const { http, session, sent } = await sessionOnly(solution), first = outcome(session.restore()); same(sent(), ['GET /api/session'], 'Кто вошёл, знает только сервер: спросите его.'); http.last().answer();
      same([await first, session.user()], [{ value: null }, null], 'Ответ 401 — не поломка: никто не вошёл. restore() отдаёт null.');
      await outcome(session.restore()); same(sent().length, 1, '«Никто не вошёл» — тоже ответ, запоминаем и его.');
      const broken = await sessionOnly(solution, { login: 'olga' }), failed = outcome(broken.session.restore()); broken.http.last().fail(500);
      same(await failed, { value: null }, 'При сбое сервера guard тоже должен получить ответ, а не ошибку: считаем, что никто не вошёл.');
      const again = outcome(broken.session.restore()); same(broken.sent().length, 2, 'Сбой — не ответ. В следующий раз нужно спросить снова.');
      broken.http.last().answer(); same((await again).value?.login, 'olga', 'Второй вопрос удался.');
    },
    account: async solution => {
      const { http, session } = await sessionOnly(solution), wrong = outcome(session.signIn('olga', 'ошибка')); http.last().answer();
      same([(await wrong).error?.status, session.user()], [401, null], 'Неверный пароль: отказ достаётся форме, никто не вошёл.');
      const admin = outcome(session.signIn('olga', 'olga123')); same(http.last().body, { login: 'olga', password: 'olga123' }, 'Логин и пароль уходят в теле запроса.');
      http.last().answer(); await admin; same([session.user()?.login, session.isAdmin()], ['olga', true], 'Ольга вошла, её роль — ADMIN.');
      const refused = outcome(session.signOut()); http.last().fail(500);
      same([(await refused).error?.status, session.user()?.login], [500, 'olga'], 'Сервер не завершил сессию: человек всё ещё вошёл, и сказать об этом нужно честно.');
      const out = outcome(session.signOut()); http.last().answer(); same(['error' in await out, session.user(), session.isAdmin()], [false, null, false], 'Сервер завершил сессию — забываем человека и здесь.');
      const user = outcome(session.signIn('ivan', 'ivan123')); http.last().answer(); await user; same([session.user()?.login, session.isAdmin()], ['ivan', false], 'Иван — сотрудник, не администратор.');
      http.expire(); const late = outcome(session.signOut()); http.last().answer();
      same(['error' in await late, session.user()], [false, null], 'Выход ответил 401: сессии уже нет, этого человек и хотел. Ошибки здесь нет.');
    },
    guard: async solution => {
      const view = await withLogin(solution, '/files', { login: 'ivan' });
      ok(!view.element.querySelector('login-page') && !view.element.querySelector('files-page'), 'Пока сервер не ответил, неизвестно, кто перед нами. Рано показывать и файлы, и вход.');
      await view.reply('GET', '/api/session'); same([view.address(), view.text('.who')], ['/files', 'Иван Серов'], 'После F5 вошедший остаётся на своей странице.');
      same(view.http.log().filter(line => line === 'GET /api/session').length, 1, 'Шапка и guard спрашивают одно и то же. Запрос нужен один.');
      const guest = await withLogin(solution, '/files?page=2'); await guest.reply('GET', '/api/session');
      same(guest.address(), '/login?returnUrl=/files?page=2', 'Незнакомца ведём на вход и запоминаем, куда он шёл.');
      await guest.enter('ivan', 'ivan123'); await guest.reply('POST', '/api/session');
      same([guest.address(), guest.text('.who')], ['/files?page=2', 'Иван Серов'], 'После входа guard пускает: решает текущий user(), а не ответ, полученный до входа.');
      await guest.go('/'); guest.session.expire(); const back = guest.go('/files'); await guest.settle(); await back;
      same(guest.address(), '/login?returnUrl=/files', 'Вход закончился, и guard снова просит войти.');
    },
    expired: async solution => {
      const view = await withLogin(solution, '/files', { login: 'olga' }); await view.reply('GET', '/api/session');
      const { TestBed } = await import('@angular/core/testing'), { HttpClient } = await import('@angular/common/http'), other = outcome(TestBed.inject(HttpClient).get('/api/files/FILE-1'));
      const [, ...both] = view.http.requests, moves = []; const { NavigationStart } = await import('@angular/router'); view.router.events.subscribe(event => { if (event instanceof NavigationStart) moves.push(decodeURIComponent(event.url)); });
      view.http.expire(); both.forEach(entry => entry.answer()); await view.settle();
      same([view.session.user(), moves], [null, ['/login?returnUrl=/files&expired=true']], 'Два запроса получили 401 одновременно. Человек забыт, переход на вход один и помнит страницу.');
      same((await other).error?.status, 401, 'Перехватчик не прячет ошибку: тот, кто спрашивал, узнаёт об отказе.');
      ok(view.element.querySelector('.expired'), 'Страница входа объясняет, что случилось: параметр expired.');
      await view.enter('olga', 'olga123'); await view.reply('POST', '/api/session'); same(view.address(), '/files', 'После нового входа человек там же, где был.');
    },
    others: async solution => {
      const view = await withLogin(solution, '/files', { login: 'olga' }); await view.reply('GET', '/api/session'); await view.reply('GET', '/api/files', 403, 'Недостаточно прав.');
      same([view.address(), view.session.user()?.login], ['/files', 'olga'], '403 — «я знаю, кто вы, но нельзя». Входить снова бесполезно.');
      same(view.text('.failed'), 'Недостаточно прав.', 'Об отказе рассказывает сама страница.');
      const guest = await withLogin(solution, '/login?returnUrl=/files'); await guest.reply('GET', '/api/session');
      same(guest.address(), '/login?returnUrl=/files', 'GET /api/session отвечает 401, если никто не вошёл. Это не «вход истёк».');
      await guest.enter('olga', 'ошибка'); await guest.reply('POST', '/api/session'); same(guest.address(), '/login?returnUrl=/files', 'Неверный пароль — тоже 401, и страницу он не меняет.');
      const member = await withLogin(solution, '/login', { login: 'ivan' }); await member.reply('GET', '/api/session');
      await member.enter('olga', 'ошибка'); await member.reply('POST', '/api/session');
      same(member.text('.who'), 'Иван Серов', 'Иван вошёл и ошибся в пароле другой учётной записи. Его собственный вход от этого не закончился.');
    },
    login: async solution => {
      const view = await withLogin(solution, '/login'); await view.reply('GET', '/api/session');
      await view.enter('olga', 'ошибка'); same([view.find('form button').disabled, view.text('form button')], [true, 'Входим…'], 'Пока сервер отвечает, кнопка выключена.');
      await view.reply('POST', '/api/session');
      same([view.text('.problem'), view.find('form button').disabled, view.find('[name=login]').value], ['Неверный логин или пароль.', false, 'olga'], 'Причина отказа видна, кнопка снова работает, набранное не потеряно.');
      await view.enter('olga', 'olga123'); same(view.all('form .problem').length, 0, 'Новая попытка началась: прежняя ошибка уже неправда.');
      await view.reply('POST', '/api/session'); same([view.address(), view.text('.who')], ['/', 'Ольга Климова'], 'Адреса для возврата нет — ведём на начальную страницу.');
      same(view.all('a.report').length, 1, 'Ольга — администратор и видит отчёт.');
    },
  }, 'session.ts', ['session.ts', 'guards.ts', 'session-expired.ts', 'login-page.ts'], { library: ['routes.ts'] }),
  'w10-05-ex1': component({
    upload: async solution => {
      need(solution, 'Files');
      const { http, api } = await client(solution.Files, { hold: true, login: 'olga' }), file = paper('смета.txt'), steps = listen(api.upload(file)), sent = http.last();
      same([sent.method, sent.path, sent.body instanceof FormData], ['POST', '/api/files', true], 'Файл уходит через FormData на /api/files.');
      ok(sent.body.get('file') === file, 'Сервер ждёт файл в поле с именем file.');
      ok(!('content-type' in sent.headers), 'Content-Type для FormData ставит сам браузер: он дописывает туда границу между частями. Указали свой — сервер не разберёт тело.');
      ok(sent.request.reportProgress, 'Проценты приходят, только если их попросить: reportProgress и observe.');
      sent.progress(250); sent.progress(1000); sent.answer();
      same(steps.values.filter(step => typeof step === 'object').map(step => step?.kind === 'done' ? ['done', step.file?.name] : [step?.kind, step?.percent]), [['progress', 25], ['progress', 100], ['done', 'смета.txt']], 'Сначала проценты, в конце сохранённый файл. Остальные события страницу не интересуют.');
    },
    download: async solution => {
      const { http, api } = await client(solution.Files, { hold: true, login: 'olga' }), wanted = outcome(api.download('/api/reports/issues.csv')); http.last().answer();
      const { value } = await wanted; same(value?.name, 'Заявки.csv', 'Имя файла знает сервер: заголовок Content-Disposition, функция nameFrom.');
      ok(value.content instanceof Blob && (await value.content.text()).includes('ISS-001'), 'Содержимое — Blob с отчётом.');
      const refused = outcome(api.download('/api/reports/issues.csv')); http.last().fail(403, 'Отчёт доступен только администратору.');
      same(solution.explain((await refused).error), 'Отчёт доступен только администратору.', 'У отказа тело тоже Blob, и explain его не прочитает. Для этого есть withReadableBody.');
    },
    save: async solution => {
      need(solution, 'saveFile'); const content = new Blob(['Привет']), story = [], { createObjectURL, revokeObjectURL } = URL;
      URL.createObjectURL = given => { story.push(given === content ? 'адрес' : 'адрес чужого содержимого'); return 'blob:http://localhost/1'; };
      URL.revokeObjectURL = url => { story.push(`освобождён ${url}`); };
      HTMLAnchorElement.prototype.click = function click() { story.push(`нажатие ${this.href} ${this.download}`); };
      try {
        const before = document.querySelectorAll('a').length; solution.saveFile({ name: 'письмо.txt', content }); await tick(30);
        same(story, ['адрес', 'нажатие blob:http://localhost/1 письмо.txt', 'освобождён blob:http://localhost/1'], 'По порядку: временный адрес, нажатие на ссылку с download, освобождение адреса.');
        same(document.querySelectorAll('a').length, before, 'Служебная ссылка не остаётся на странице.');
      } finally { Object.assign(URL, { createObjectURL, revokeObjectURL }); delete HTMLAnchorElement.prototype.click; }
    },
    limits: async solution => {
      const limit = 5 * 1024 * 1024, { problemWith } = solution;
      same([0, 1, limit, limit + 1].map(size => problemWith(paper('файл', size))), ['Файл пустой.', null, null, 'Файл больше 5 МБ.'], 'Размеры 0, 1, ровно 5 МБ и на байт больше.');
      const view = await uploading(solution); await view.choose(paper('видео.mp4', limit + 1));
      same([view.sees(), view.http.requests.length], ['Файл больше 5 МБ.', 0], 'Заведомо негодный файл не отправляем, причину показываем сразу.');
    },
    progress: async solution => {
      const view = await uploading(solution); await view.choose(undefined); same(view.http.requests.length, 0, 'Человек закрыл окно выбора: отправлять нечего.');
      await view.choose(paper('смета.txt')); same([view.sees(), view.find('progress').value], ['Отправлено 0 %', 0], 'Отправка началась.');
      await view.reply(request => request.progress(400)); same([view.sees(), view.find('progress').value], ['Отправлено 40 %', 40], 'Проценты растут.');
      await view.reply(request => request.progress(1000)); same([view.sees(), view.done.length], ['Сервер сохраняет файл…', 0], '100 % — это «всё отправлено», а не «сохранено». Успех известен только из ответа.');
      await view.reply(request => request.answer()); same([view.sees(), view.done.map(({ id, name }) => [id, name])], ['', [['FILE-1', 'смета.txt']]], 'Сервер ответил: форма свободна, событие uploaded отдаёт сохранённый файл.');
    },
    refusal: async solution => {
      const view = await uploading(solution); await view.choose(paper('смета.txt')); await view.reply(request => request.fail(413, 'Файл больше 5 МБ.'));
      same([view.sees(), view.done.length], ['Файл больше 5 МБ.', 0], 'Решает сервер: его отказ нужно показать, даже если своя проверка пройдена.');
      await view.choose(paper('смета.txt')); same(view.sees(), 'Отправлено 0 %', 'Новая попытка началась, прежняя ошибка исчезла.');
      await view.reply(request => request.offline()); same([view.sees(), view.find('input').disabled], ['Нет связи с сервером.', false], 'Связь оборвалась: сообщаем и даём попробовать ещё раз.');
    },
    cancel: async solution => {
      const view = await uploading(solution); await view.choose(paper('смета.txt')); await view.reply(request => request.progress(500)); await view.click('.cancel');
      same([view.http.last().state, view.sees(), view.done.length], ['cancelled', '', 0], '«Отменить» прекращает запрос и освобождает форму.');
      await view.choose(paper('смета.txt')); same(view.http.requests.length, 2, 'После отмены можно отправить снова.'); view.destroy();
      same(view.http.last().state, 'cancelled', 'Человек ушёл со страницы: показывать проценты некому, запрос прекращаем.');
    },
    again: async solution => {
      const view = await uploading(solution); await view.choose(paper('смета.txt')); await view.reply(request => request.fail(500)); const failed = view.resets();
      await view.choose(paper('видео.mp4', 5 * 1024 * 1024 + 1)); const refused = view.resets(); await view.choose(paper('смета.txt')); await view.reply(request => request.answer());
      ok(failed > 0 && refused > failed && view.resets() > refused, 'Поле хранит прежний файл, и повторный выбор того же файла не вызывает change. Очищайте поле: picker.value = \'\'. Это нужно и после отказа, и после негодного файла, и после успеха.');
    },
  }, 'upload-file.ts', ['files.ts', 'save-file.ts', 'upload-file.ts'], { library: ['explain.ts'] }),
  'w10-workshop-ex1': component({
    door: async solution => {
      const guest = await cabinet(solution); await guest.reply('GET', '/api/session');
      same([guest.address(), guest.waits()], ['/login?returnUrl=/cabinet', []], 'Незнакомца ведём на вход. Запросов кабинета ещё нет.');
      await guest.enter('ivan', 'ivan123'); await guest.reply('POST', '/api/session');
      same([guest.address(), guest.text('.who'), guest.text('h1')], ['/cabinet', 'Иван Серов', 'Кабинет'], 'После входа открывается кабинет.');
      same((await cabinet(solution, '/старая/ссылка', { login: 'ivan' })).address(), '/cabinet', 'Остальные адреса ведут в кабинет.');
    },
    together: async solution => {
      const view = await cabinet(solution, '/cabinet', { login: 'ivan', files: ['смета.txt'] });
      same(view.waits(), LOADS, 'Блоки спрашивают одновременно: второй не ждёт первого.');
      same([view.sees('summary-block', '.loading', '.numbers'), view.sees('files-block', '.loading', '.file', '.empty')], [['.loading'], ['.loading']], 'Пока ответа нет, каждый блок говорит, что загружается.');
      await view.reply('GET', '/api/summary');
      same([view.texts('.numbers li'), view.sees('files-block', '.loading', '.file')], [['Открыто: 15', 'В работе: 7', 'Выполнено: 10'], ['.loading']], 'Сводка пришла и показана. Файлы ещё в пути, и она их не ждёт.');
      await view.reply('GET', '/api/files');
      same([view.names(), view.find('files-block .name').getAttribute('href')], [['смета.txt'], '/api/files/FILE-101'], 'У файла ссылка, по которой его скачивает сам браузер.');
      const empty = await cabinet(solution, '/cabinet', { login: 'ivan' }); await empty.reply('GET', '/api/files'); same(empty.sees('files-block', '.empty', '.file', '.loading'), ['.empty'], 'Файлов нет — так и пишем.');
    },
    apart: async solution => {
      const view = await cabinet(solution, '/cabinet', { login: 'ivan', files: ['смета.txt'] }); await view.reply('GET', '/api/summary', 500, 'Сводка сломалась.'); await view.reply('GET', '/api/files');
      same([view.sees('summary-block', '.loading', '.failed', '.numbers'), view.text('summary-block .failed').includes('Сводка сломалась.'), view.names()], [['.failed'], true, ['смета.txt']], 'Сводка отказала, файлы работают.');
      await view.click('summary-block .retry'); same([view.waits(), view.sees('summary-block', '.loading', '.failed'), view.names()], [['GET /api/summary'], ['.loading'], ['смета.txt']], '«Повторить» касается только своего блока.');
      await view.reply('GET', '/api/summary'); same(view.sees('summary-block', '.numbers', '.failed'), ['.numbers'], 'Повтор удался.');
      const other = await cabinet(solution, '/cabinet', { login: 'ivan' }); await other.reply('GET', '/api/files', 500, 'Склад закрыт.'); await other.reply('GET', '/api/summary');
      same([other.sees('files-block', '.failed', '.empty', '.file'), other.text('files-block .failed').includes('Склад закрыт.'), other.sees('summary-block', '.numbers')], [['.failed'], true, ['.numbers']], 'И наоборот: отказ списка — не «файлов нет», а сводка на месте.');
      await other.click('files-block .retry'); await other.reply('GET', '/api/files'); same(other.sees('files-block', '.failed', '.empty'), ['.empty'], 'Повтор списка удался.');
    },
    expired: async solution => {
      const view = await cabinet(solution, '/cabinet', { login: 'olga' }), { NavigationStart } = await import('@angular/router'), moves = []; view.router.events.subscribe(event => { if (event instanceof NavigationStart) moves.push(decodeURIComponent(event.url)); });
      view.http.waiting().forEach(entry => entry.fail(401, 'Войдите, чтобы продолжить.')); await view.settle();
      same(moves, ['/login?returnUrl=/cabinet&expired=true'], 'Оба запроса получили 401. Переход на вход один. Есть ли sessionExpired в app.config.ts?');
      ok(view.all('.expired').length === 1, 'LoginPage не узнала, почему попросили войти снова: параметры адреса попадают в её входы через withComponentInputBinding().');
      await view.enter('olga', 'olga123'); await view.reply('POST', '/api/session');
      same([view.address(), view.waits()], ['/cabinet', LOADS], 'После входа — снова кабинет, и блоки спрашивают заново.');
    },
    upload: async solution => {
      const view = await cabinet(solution, '/cabinet', { login: 'ivan', files: ['смета.txt'] }); await view.reply('GET', '/api/summary'); await view.reply('GET', '/api/files');
      await pick(view, paper('план.txt')); await view.reply('POST', '/api/files');
      same([view.toasts(), view.waits()], [['Файл «план.txt» сохранён'], ['GET /api/files']], 'Файл сохранён: сообщение и повторное чтение списка. Сводка тут ни при чём.');
      same([view.names(), view.sees('files-block', '.loading')], [['смета.txt'], []], 'Пока список перечитывают, прежние строки на месте, экран не прыгает.');
      view.http.model.files.set('FILE-9', { ...view.http.model.files.get('FILE-101'), id: 'FILE-9', name: 'от коллеги.txt' }); await view.reply('GET', '/api/files');
      same(view.names(), ['смета.txt', 'план.txt', 'от коллеги.txt'], 'Список берётся у сервера: там мог поработать кто-то ещё.');
      await pick(view, paper('план.txt')); await view.reply('POST', '/api/files', 413, 'Файл больше 5 МБ.'); same([view.toasts().length, view.waits()], [1, []], 'Файл не принят: радоваться и перечитывать нечего.');
      await pick(view, paper('акт.txt')); await view.reply('POST', '/api/files'); await view.reply('GET', '/api/files', 500, 'Склад закрыт.');
      same(view.sees('files-block', '.failed', '.file'), ['.failed'], 'Перечитать не удалось: прежний список уже неправда, показываем отказ.');
    },
    remove: async solution => {
      const view = await cabinet(solution, '/cabinet', { login: 'ivan', files: ['смета.txt', 'план.txt', 'акт.txt'] }); await view.reply('GET', '/api/summary'); await view.reply('GET', '/api/files');
      const button = name => view.row(name).querySelector('.remove'), press = async name => { button(name).click(); await view.settle(); }, states = () => ['смета.txt', 'план.txt', 'акт.txt'].map(name => button(name).disabled);
      await press('смета.txt'); same([view.waits(), states()], [['DELETE /api/files/FILE-101'], [true, false, false]], 'Выключена кнопка только той строки, которую удаляют.');
      await press('план.txt'); same([view.waits().length, states()], [2, [true, true, false]], 'Второе удаление не отменяет первое.');
      await view.reply('DELETE', '/api/files/FILE-102', 503, 'Сервер занят.');
      same([view.toasts('.problem'), states(), view.waits()], [['Файл «план.txt» не удалён. Сервер занят.'], [true, false, false], ['DELETE /api/files/FILE-101']], 'Отказ: причина в сообщении, строка на месте, кнопка снова работает. Запись сама не повторяется.');
      await view.reply('DELETE', '/api/files/FILE-101'); same([view.toasts().at(-1), view.waits(), view.sees('files-block', '.loading')], ['Файл «смета.txt» удалён', ['GET /api/files'], []], 'Удалён: сообщение и новое чтение списка, прежние строки пока на месте.');
      await view.reply('GET', '/api/files'); same(view.names(), ['план.txt', 'акт.txt'], 'Удалённого файла в списке нет.');
      await press('акт.txt'); view.http.model.files.delete('FILE-103'); await view.reply('DELETE', '/api/files/FILE-103');
      same([view.toasts('.problem').length, view.toasts().at(-1), view.waits()], [1, 'Файл «акт.txt» удалён', ['GET /api/files']], '404 на удаление: файла уже нет, этого человек и хотел.');
    },
    report: async solution => {
      const member = await cabinet(solution, '/cabinet', { login: 'ivan' }); same(member.all('report-block').length, 0, 'Иван не администратор, и блока отчёта у него нет.');
      const view = await cabinet(solution, '/cabinet', { login: 'olga' }), saved = [], { createObjectURL, revokeObjectURL } = URL;
      URL.createObjectURL = () => 'blob:http://localhost/1'; URL.revokeObjectURL = () => {}; HTMLAnchorElement.prototype.click = function click() { saved.push(this.download); };
      try {
        await view.click('report-block .report'); same([view.waits().filter(line => line.includes('reports')), view.find('.report').disabled], [['GET /api/reports/issues.csv'], true], 'Отчёт готовится: второе нажатие не нужно.');
        await view.reply('GET', '/api/reports/issues.csv'); same([saved, view.find('.report').disabled], [['Заявки.csv'], false], 'Отчёт скачан под именем из ответа, кнопка снова работает.');
        await view.click('.report'); await view.reply('GET', '/api/reports/issues.csv', 403, 'Отчёт доступен только администратору.'); await tick(10); await view.settle();
        same([saved.length, view.toasts('.problem'), view.find('.report').disabled], [1, ['Отчёт не готов. Отчёт доступен только администратору.'], false], 'Роль могли отобрать минуту назад. Решил сервер, а страница показала его причину.');
      } finally { Object.assign(URL, { createObjectURL, revokeObjectURL }); delete HTMLAnchorElement.prototype.click; }
    },
    wires: async solution => {
      const view = await cabinet(solution, '/cabinet', { login: 'ivan' }); await view.reply('GET', '/api/files');
      const bar = () => view.text('.bar') !== '', first = await view.reply('GET', '/api/summary', 503, 'Перегружен.'), between = bar(); await tick(30); await view.settle();
      same([between, bar(), view.waits(), view.sees('summary-block', '.failed')], [true, true, ['GET /api/summary'], []], 'Ответ 503 на чтение повторяется сам, и всё это время человек ждёт: полоса не гаснет, отказ не показан. Все ли перехватчики в app.config.ts и верен ли порядок?');
      const second = await view.reply('GET', '/api/summary'), id = 'x-request-id';
      ok(first.headers[id], 'У запроса нет номера X-Request-Id.'); same([second.headers[id] === first.headers[id], bar(), view.sees('summary-block', '.numbers')], [true, false, ['.numbers']], 'Обе попытки под одним номером, сводка показана, ждать больше нечего.');
    },
  }, 'app.config.ts', ['app.config.ts', 'routes.ts', 'cabinet-page.ts', 'summary-block.ts', 'files-block.ts', 'report-block.ts'], { library: ['preview.ts', 'parts/session.ts', 'parts/retry-reads.ts'] }),
};
