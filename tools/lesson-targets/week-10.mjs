import { need, ok, same, tick } from './define.mjs';
import { component, host, members, service } from './render.mjs';
import { listen, withTimers } from './rx.mjs';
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
};
