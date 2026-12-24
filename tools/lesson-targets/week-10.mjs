import { frozen, need, ok, same, tick } from './define.mjs';
import { component, host, members, service } from './render.mjs';
import { listen, outcome, play, withTimers } from './rx.mjs';
import { server } from './server.mjs';

/** The learner's service with the teaching server behind HttpClient; the check answers the requests. */
async function client(token, options = { hold: true }) {
  const http = await server(options);
  return { http, api: await service(token, ...http.providers) };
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
};
