import { need, ok, same, tick } from './define.mjs';
import { component, render, service } from './render.mjs';
import { listen, play } from './rx.mjs';
import { server } from './server.mjs';

/**
 * Readers of one cache in virtual time. Every request takes 100 ms and is answered «курс 1», «курс 2»…, `broken` lists the numbers of requests that fail.
 * A step is [ms, 'who', key] to read, [ms, 'who'] to leave, or [ms, cache => …]. The log says when, who, how much to trust and what.
 */
async function cached(solution, options, steps, { broken = [], limit } = {}) {
  need(solution, 'ReadCache');
  const { requests, values } = await play(({ request, rx }) => new rx.Observable(log => {
    const now = () => rx.asyncScheduler.now(), start = now(), readers = new Map(); let number = 0;
    const cache = new solution.ReadCache(key => rx.defer(() => { const answer = `${key} ${++number}`; return request(answer, 100, broken.includes(number) ? new Error('503') : answer); }), { fresh: 1000, limit: 10, ...options });
    const write = text => log.next(`${now() - start} ${text}`);
    for (const [ms, who, key] of steps) rx.timer(ms).subscribe(() => {
      if (typeof who === 'function') { who(cache); return; }
      if (key === undefined) { readers.get(who)?.unsubscribe(); return; }
      readers.set(who, cache.read(key).subscribe({ next: ({ kind, value, error }) => write(`${who}: ${kind} ${value}${error ? ` (${error.message})` : ''}`), error: error => write(`${who}: отказ ${error.message}`) }));
    });
    return () => { for (const reader of readers.values()) reader.unsubscribe(); };
  }), limit);
  return { requests, seen: values };
}

/** The service behind the desk, on the teaching server. The check answers every request itself. */
async function reader(solution) {
  need(solution, 'IssueReader'); const { provideHttpClient } = await import('@angular/common/http'), http = await server({ hold: true });
  const issues = await service(solution.IssueReader, provideHttpClient(), http.providers);
  return { issues, http, asked: () => http.requests.filter(entry => entry.method === 'GET').map(({ path, query: { size, ...query } }) => `${path.slice(5)}${Object.keys(query).length ? `?${new URLSearchParams(query)}` : ''}`), kinds: reading$ => listen(reading$, ({ kind, value }) => `${kind} ${value.status ?? value.total}`) };
}

/**
 * Autosave in virtual time: a pause of 300 ms, repeats after 500 and 1000 ms, a request takes 100 ms. `answers` lists the failures of the first requests:
 * '503' passes by itself, '400' does not, '' is a success. A step is [ms, id, patch], [ms, autosave => …] or [ms, 'сколько'] to note the counter.
 * `sent` tells when a request left and with what, `states` — when the state of a record changed.
 */
async function autosaved(solution, steps, { answers = [], took = 100, limit, options } = {}) {
  need(solution, 'Autosave'); const errors = [], fields = patch => JSON.stringify(Object.fromEntries(Object.entries(patch).sort()));
  const { requests, values } = await play(({ request, rx }) => new rx.Observable(log => {
    const now = () => rx.asyncScheduler.now(), start = now(), left = [...answers], last = new Map();
    const autosave = new solution.Autosave((id, patch) => rx.defer(() => { const failure = left.shift(); return request(`${id} ${fields(patch)}`, took, failure ? new Error(failure) : patch); }), { pause: 300, retries: [500, 1000], temporary: error => error?.message === '503', ...options });
    const look = (late = 0) => { for (const [id, state] of autosave.states()) if (last.get(id) !== state.kind) { last.set(id, state.kind); if (state.error) errors.push(state.error.message); log.next(`${now() - start - late} ${id}: ${state.kind}`); } };
    const work = [rx.interval(1).subscribe(() => look(1)), ...steps.map(([ms, what, patch]) => rx.timer(ms).subscribe(() => { if (typeof what === 'function') what(autosave); else if (what === 'сколько') log.next(`${now() - start} не сохранено ${autosave.unsaved()}`); else autosave.change(what, patch); look(); }))];
    return () => { for (const part of work) part.unsubscribe(); };
  }), limit).catch(error => { throw /^\d{3}$/.test(error?.message) ? new Error(`Отказ ${error.message} никто не обработал. Он должен стать состоянием записи, а очередь — работать дальше.`) : error; });
  return { sent: requests.filter(line => line.startsWith('→')).map(line => line.slice(2)), requests, states: values, errors };
}

/** The learner's service on the teaching server; `after(ms)` lets the pause pass. */
async function issueAutosave(solution, options = {}) {
  need(solution, 'IssueAutosave'); const { provideHttpClient } = await import('@angular/common/http'), http = await server({ hold: true, ...options });
  // Timers of equal length may swap by a millisecond, so a request is found by its address.
  return { autosave: await service(solution.IssueAutosave, provideHttpClient(), http.providers), http, after: ms => new Promise(done => setTimeout(done, ms)), to: id => http.waiting().find(({ path }) => path.endsWith(id)) };
}
const leaving = () => { const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented; };

export const week16 = {
  'w16-01-ex1': component({
    once: async solution => {
      const { requests, seen } = await cached(solution, {}, [[0, 'Анна', 'курс'], [50, 'Борис', 'курс'], [60, 'Глеб', 'план'], [400, 'Вера', 'курс']]);
      same(requests, ['→ курс 1 0', '→ план 2 60', '← курс 1 100', '← план 2 160'], 'Анна и Борис ждут один запрос, Вере он уже не нужен. Другой ключ — другой запрос.');
      same(seen, ['100 Анна: fresh курс 1', '100 Борис: fresh курс 1', '160 Глеб: fresh план 2', '400 Вера: fresh курс 1'], 'Каждый читатель получает fresh один раз.');
      const lazy = await cached(solution, {}, [[0, cache => { cache.read('курс'); }]]); same(lazy.requests, [], 'read без подписки ничего не отправляет.');
      let stream; const again = await cached(solution, {}, [[0, cache => { stream = cache.read('курс'); stream.subscribe(); }], [500, () => { stream.subscribe(); }]]); same(again.requests.length, 2, 'Один и тот же поток, вторая подписка через полсекунды: ответ уже в кэше. Решайте при подписке, а не при вызове read.');
      const { of } = await import('rxjs'), cache = new solution.ReadCache(() => of('сразу'), { fresh: 1000, limit: 5 }), twice = [listen(cache.read('к'), ({ value }) => value), listen(cache.read('к'), ({ value }) => value)];
      same(twice.map(({ values }) => values), [['сразу', 'конец'], ['сразу', 'конец']], 'После последнего значения поток завершается, даже если ответ пришёл в ту же секунду.');
    },
    age: async solution => {
      const { requests, seen } = await cached(solution, {}, [[0, 'Анна', 'курс'], [1050, 'Борис', 'курс'], [1200, 'Вера', 'курс'], [1250, 'Глеб', 'курс'], [2200, 'Дина', 'курс']]);
      same(requests, ['→ курс 1 0', '← курс 1 100', '→ курс 2 1200', '← курс 2 1300'], 'Ответ пришёл на сотой миллисекунде и свеж тысячу: до 1100. Обновление — одно на всех.');
      same(seen, ['100 Анна: fresh курс 1', '1050 Борис: fresh курс 1', '1200 Вера: updating курс 1', '1250 Глеб: updating курс 1', '1300 Вера: fresh курс 2', '1300 Глеб: fresh курс 2', '2200 Дина: fresh курс 2'], 'Старое значение видно сразу как updating, новое приходит следом. Возраст считается от последнего ответа.');
    },
    failure: async solution => {
      const first = await cached(solution, {}, [[0, 'Анна', 'курс'], [50, 'Борис', 'курс'], [200, 'Вера', 'курс']], { broken: [1] });
      same([first.seen, first.requests.length], [['100 Анна: отказ 503', '100 Борис: отказ 503', '300 Вера: fresh курс 2'], 4], 'Помнить нечего: отказ — это ошибка потока для всех, кто ждал. Следующий читатель пробует снова.');
      const later = await cached(solution, {}, [[0, 'Анна', 'курс'], [1500, 'Борис', 'курс'], [1700, 'Вера', 'курс']], { broken: [2] });
      same(later.seen, ['100 Анна: fresh курс 1', '1500 Борис: updating курс 1', '1600 Борис: outdated курс 1 (503)', '1700 Вера: updating курс 1', '1800 Вера: fresh курс 3'], 'Обновить не вышло: остаётся старое значение и причина. Следующий читатель пробует снова.');
      const cache = new solution.ReadCache(() => { throw new Error('сломан адрес'); }, { fresh: 1000, limit: 5 });
      same(listen(cache.read('к')).values, ['ошибка потока: сломан адрес'], 'load бросил ошибку, не вернув поток. Для читателя это такой же отказ.');
    },
    leave: async solution => {
      const one = await cached(solution, {}, [[0, 'Анна', 'курс'], [20, 'Борис', 'курс'], [50, 'Анна'], [300, 'Вера', 'курс']]);
      same([one.requests, one.seen], [['→ курс 1 0', '← курс 1 100'], ['100 Борис: fresh курс 1', '300 Вера: fresh курс 1']], 'Анна ушла, Борис ждёт: запрос продолжается.');
      const all = await cached(solution, {}, [[0, 'Анна', 'курс'], [50, 'Анна'], [300, 'Вера', 'курс']]);
      same([all.requests, all.seen], [['→ курс 1 0', '× курс 1 50', '→ курс 2 300', '← курс 2 400'], ['400 Вера: fresh курс 2']], 'Ушёл последний: запрос отменён, следующий читатель начинает новый.');
      const old = await cached(solution, {}, [[0, 'Анна', 'курс'], [1500, 'Борис', 'курс'], [1550, 'Борис'], [1700, 'Вера', 'курс']]);
      same(old.seen, ['100 Анна: fresh курс 1', '1500 Борис: updating курс 1', '1700 Вера: updating курс 1', '1800 Вера: fresh курс 3'], 'Борис ушёл во время обновления: запомненное осталось и по-прежнему старое.');
    },
    forget: async solution => {
      const { requests, seen } = await cached(solution, {}, [[0, 'Анна', 'курс'], [300, cache => cache.forget()], [310, 'Борис', 'курс']]);
      same([requests.length, seen.at(-1)], [4, '410 Борис: fresh курс 2'], 'После forget старое значение не показывают даже на миг.');
      const race = await cached(solution, {}, [[0, 'Анна', 'курс'], [50, cache => cache.forget()], [70, 'Борис', 'курс'], [120, 'Вера', 'курс'], [300, 'Глеб', 'курс']]);
      same(race.requests, ['→ курс 1 0', '→ курс 2 70', '← курс 1 100', '← курс 2 170'], 'Забыли, пока запрос шёл. Борис начинает новый, а прежний не отменён: его ждёт Анна.');
      same(race.seen, ['100 Анна: fresh курс 1', '170 Борис: fresh курс 2', '170 Вера: fresh курс 2', '300 Глеб: fresh курс 2'], 'Опоздавший ответ получает только Анна. В кэш он не попал и новый запрос не сбил.');
      const some = await cached(solution, {}, [[0, 'Анна', 'список 1'], [10, 'Борис', 'список 2'], [20, 'Вера', 'заявка'], [200, cache => cache.forget(key => key.startsWith('список'))], [210, 'Анна', 'список 1'], [220, 'Борис', 'список 2'], [230, 'Вера', 'заявка']]);
      same(some.requests.filter(line => line.startsWith('→')), ['→ список 1 1 0', '→ список 2 2 10', '→ заявка 3 20', '→ список 1 4 210', '→ список 2 5 220'], 'forget с условием забывает только подходящие ключи.');
    },
    expire: async solution => {
      const { requests, seen } = await cached(solution, {}, [[0, 'Анна', 'курс'], [300, cache => cache.expire()], [310, 'Борис', 'курс'], [500, 'Вера', 'курс']]);
      same([requests.length, seen.slice(1)], [4, ['310 Борис: updating курс 1', '410 Борис: fresh курс 2', '500 Вера: fresh курс 2']], 'После expire запомненное ещё показывают, но как старое, и сразу обновляют.');
      const race = await cached(solution, {}, [[0, 'Анна', 'курс'], [1500, 'Борис', 'курс'], [1550, cache => cache.expire()], [1570, 'Вера', 'курс'], [1620, 'Глеб', 'курс'], [1800, 'Дина', 'курс']]);
      same(race.requests.slice(2), ['→ курс 2 1500', '→ курс 3 1570', '← курс 2 1600', '← курс 3 1670'], 'Данные изменились, пока шёл запрос Бориса: его ответ уже не новость. Вера начинает новый запрос, прежний не отменён.');
      same(race.seen.slice(1), ['1500 Борис: updating курс 1', '1570 Вера: updating курс 1', '1600 Борис: fresh курс 2', '1620 Глеб: updating курс 1', '1670 Вера: fresh курс 3', '1670 Глеб: fresh курс 3', '1800 Дина: fresh курс 3'], 'Ответ, начатый до expire, кэш не запоминает.');
      const early = await cached(solution, {}, [[0, 'Анна', 'курс'], [50, cache => cache.expire()], [70, 'Борис', 'курс'], [300, 'Вера', 'курс']]);
      same(early.seen, ['100 Анна: fresh курс 1', '170 Борис: fresh курс 2', '300 Вера: fresh курс 2'], 'То же, если запомненного ещё нет: Борис не присоединяется к запросу, начатому до изменения.');
      const some = await cached(solution, {}, [[0, 'Анна', 'список'], [10, 'Борис', 'заявка'], [200, cache => cache.expire(key => key === 'список')], [210, 'Анна', 'список'], [220, 'Борис', 'заявка']]);
      same(some.requests.filter(line => line.startsWith('→')), ['→ список 1 0', '→ заявка 2 10', '→ список 3 210'], 'expire с условием касается только подходящих ключей.');
    },
    put: async solution => {
      const { requests, seen } = await cached(solution, {}, [[0, cache => cache.put('курс', 'записано')], [500, 'Анна', 'курс'], [1500, 'Борис', 'курс']]);
      same([requests, seen], [['→ курс 1 1500', '← курс 1 1600'], ['500 Анна: fresh записано', '1500 Борис: updating записано', '1600 Борис: fresh курс 1']], 'put запоминает без запроса, и возраст идёт от этой минуты.');
      const race = await cached(solution, {}, [[0, 'Анна', 'курс'], [50, cache => cache.put('курс', 'записано')], [60, 'Борис', 'курс'], [200, 'Вера', 'курс']]);
      same([race.requests, race.seen], [['→ курс 1 0', '← курс 1 100'], ['60 Борис: fresh записано', '100 Анна: fresh курс 1', '200 Вера: fresh записано']], 'Запрос начался до записи: его ответ старше и заменить записанное не может.');
    },
    limit: async solution => {
      const { requests } = await cached(solution, { limit: 2 }, [[0, 'а', 'один'], [200, 'б', 'два'], [400, 'в', 'один'], [600, 'г', 'три'], [800, 'д', 'один'], [850, 'е', 'два']]);
      same(requests.filter(line => line.startsWith('→')), ['→ один 1 0', '→ два 2 200', '→ три 3 600', '→ два 4 850'], 'Помним два значения. Пришло третье: лишним стало «два», ведь «один» читали позже.');
    },
    page: async solution => {
      const { issues, http, asked, kinds } = await reader(solution), first = kinds(issues.page({ q: '  Форма ', status: 'OPEN' })), second = kinds(issues.page({ status: 'OPEN', q: 'форма' }));
      same([http.requests.length, http.last().query.status, http.last().query.q?.trim().toLowerCase()], [1, 'OPEN', 'форма'], 'Пробелы по краям и регистр не меняют отбор: запрос один.');
      http.last().answer(); same([first.values.length, first.values[0], second.values[0]], [2, second.values[0], first.values[0]], 'Ответ получили оба читателя.');
      const all = kinds(issues.page({ q: ' ', status: '' })); same(asked().at(-1), 'issues', 'Пустые параметры на сервер не отправляются.'); http.last().answer(); same(all.values, ['fresh 32', 'конец'], 'Без отбора — все заявки.');
      kinds(issues.page({ q: '', status: 'OPEN' })); same(asked().at(-1), 'issues?status=OPEN', 'Другой отбор — другой запрос.');
    },
    change: async solution => {
      const { issues, http, asked, kinds } = await reader(solution), next = () => http.last().answer();
      for (const status of ['', 'OPEN']) { kinds(issues.page({ q: '', status })); next(); } for (const id of ['ISS-001', 'ISS-004']) { kinds(issues.issue(id)); next(); }
      same(issues.version(), 0, 'version начинается с нуля.'); const before = asked().length, sent = issues.change('ISS-001', 'DONE'); same(http.requests.length, before, 'change без подписки ничего не отправляет.');
      const saved = listen(sent, issue => issue.status); same([http.last().method, http.last().path, http.last().body, issues.version()], ['PATCH', '/api/issues/ISS-001', { status: 'DONE' }, 0], 'Одна запись. Пока ответа нет, ничего не изменилось.');
      next(); same([saved.values, issues.version(), kinds(issues.issue('ISS-001')).values, asked().length], [['DONE', 'конец'], 1, ['fresh DONE', 'конец'], before], 'Заявка из ответа уже в кэше: читать её заново незачем. version вырос.');
      kinds(issues.issue('ISS-004')); same(asked().length, before, 'Остальные заявки не изменились и остались в кэше.');
      const list = kinds(issues.page({ q: '', status: 'OPEN' })); same([asked().at(-1), list.values], ['issues?status=OPEN', ['updating 15']], 'Заявка могла выйти из отбора: страницы устарели. Старую показывают сразу и обновляют.'); next(); same(list.values, ['updating 15', 'fresh 14', 'конец'], 'Обновлённая страница пришла.');
      const failed = listen(issues.change('ISS-004', 'DONE')); http.last().offline(); same([failed.values.length, failed.values[0]?.startsWith('ошибка потока'), issues.version()], [1, true, 2], 'Связь оборвалась. Ошибка доходит до вызывающего, version вырос.');
      const again = kinds(issues.issue('ISS-004')); same([asked().at(-1), again.values], ['issues/ISS-004', ['updating IN_PROGRESS']], 'Сохранил ли сервер, неизвестно: заявку спрашивают заново.'); next(); kinds(issues.page({ q: '', status: 'OPEN' })); same(asked().at(-1), 'issues?status=OPEN', 'Страницы — тоже.');
    },
    clear: async solution => {
      const { issues, http, asked, kinds } = await reader(solution); kinds(issues.page({ q: '', status: '' })); http.last().answer(); kinds(issues.issue('ISS-001')); http.last().answer();
      issues.clear(); const seen = [kinds(issues.page({ q: '', status: '' })).values, kinds(issues.issue('ISS-001')).values]; same([seen, asked().length, issues.version()], [[[], []], 4, 1], 'Вошёл другой человек: прежнее не показывают даже на миг, version вырос.');
    },
    desk: async solution => {
      need(solution, 'Desk'); const { provideHttpClient } = await import('@angular/common/http'), http = await server({ hold: true }), view = await render(solution.Desk, { providers: [provideHttpClient(), http.providers] });
      const answer = async () => { http.last().answer(); await view.stable(); }, open = async index => { await view.click(view.all('.row')[index]); await tick(); await view.stable(); }; await answer();
      same(view.all('.row').length, 6, 'Список появился.'); await open(0); await answer(); await open(1); await answer(); const count = http.requests.length, title = view.texts('.row')[0].replace(/ (Открыта|В работе|Закрыта)$/, '');
      await open(0); same([view.text('h3'), http.requests.length, view.texts('.state')], [title, count, ['', '']], 'Вернулись к первой заявке: она видна сразу, без запроса и без «Загружаем».');
      await view.click('.change'); await answer(); await tick(); await view.stable(); same([view.text('.card').includes('Закрыта'), http.waiting().map(entry => entry.path), view.all('.row').length, view.text('.list .state')], [true, ['/api/issues'], 6, 'Обновляем…'], 'Закрыли заявку: карточка обновилась из ответа, прежний список виден и обновляется.');
      ok(http.requests.filter(entry => entry.method === 'PATCH').length === 1, 'Запись одна.');
    },
  }, 'read-cache.ts', ['read-cache.ts', 'issue-reader.ts'], { library: ['desk.ts'] }),
  'w16-02-ex1': component({
    pause: async solution => {
      const { sent, states } = await autosaved(solution, [[0, 'А', { title: 'п' }], [100, 'А', { title: 'пи' }], [200, 'А', { status: 'DONE' }], [350, 'А', { title: 'письмо' }]]);
      same(sent, ['А {"status":"DONE","title":"письмо"} 650'], 'Четыре правки, между ними меньше 300 мс. Уходит одна запись со всеми полями, через 300 мс после последней.');
      same(states, ['0 А: saving', '750 А: saved'], 'saving видно с первой правки, saved — только после ответа.');
      const empty = await autosaved(solution, [[0, autosave => { ok(autosave.unsaved() === 0 && autosave.states().size === 0, 'Пока ничего не меняли, записей нет.'); }]]); same(empty.sent, [], 'Без правок нет и запросов.');
    },
    order: async solution => {
      const { requests, states } = await autosaved(solution, [[0, 'А', { title: 'пис' }], [400, 'А', { title: 'письмо' }]], { took: 1000 });
      same(requests, ['→ А {"title":"пис"} 300', '← А {"title":"пис"} 1300', '→ А {"title":"письмо"} 1300', '← А {"title":"письмо"} 2300'], 'Второй запрос той же заявки ждёт конца первого, иначе на сервере может остаться прежнее.');
      same(states, ['0 А: saving', '2300 А: saved'], 'saved — когда принято последнее, что набрал человек.');
    },
    apart: async solution => {
      const { requests } = await autosaved(solution, [[0, 'А', { title: 'письмо' }], [50, 'Б', { title: 'счёт' }], [100, 'В', { title: 'акт' }]], { took: 1000 });
      same(requests.slice(0, 3), ['→ А {"title":"письмо"} 300', '→ Б {"title":"счёт"} 350', '→ В {"title":"акт"} 400'], 'Разные заявки сохраняются одновременно, и пауза у каждой своя.');
    },
    merge: async solution => {
      const other = await autosaved(solution, [[0, 'А', { title: 'письмо', priority: 'LOW' }], [350, 'А', { status: 'DONE' }], [500, 'А', { priority: 'HIGH' }]], { took: 1000 });
      same(other.sent, ['А {"priority":"LOW","title":"письмо"} 300', 'А {"priority":"HIGH","status":"DONE"} 1300'], 'Пока запрос шёл, изменили статус и срочность. Вторым уходит только то, чего сервер ещё не принял: название он уже знает.');
      const back = await autosaved(solution, [[0, 'А', { title: 'письмо' }], [350, 'А', { title: 'пись' }], [400, 'А', { title: 'письмо' }]], { took: 1000 });
      same([back.sent.length, back.states], [1, ['0 А: saving', '1300 А: saved']], 'Поправили и вернули как было. На сервере уже то, что нужно: второй запрос ни к чему.');
    },
    retry: async solution => {
      const { sent, states } = await autosaved(solution, [[0, 'А', { title: 'письмо' }], [600, 'А', { status: 'DONE' }], [700, 'Б', { title: 'счёт' }]], { answers: ['503', '503'] });
      same(sent, ['А {"title":"письмо"} 300', 'А {"status":"DONE","title":"письмо"} 900', 'Б {"title":"счёт"} 1000', 'А {"status":"DONE","title":"письмо"} 2000'], 'Повторы через 500 и 1000 мс. Каждый отправляет всё, что не сохранено сейчас, вместе с правкой, сделанной за время паузы. Б не ждёт А.');
      same(states.filter(line => line.includes('А')).filter(line => !line.includes('saving')), ['400 А: retrying', '1000 А: retrying', '2100 А: saved'], 'Во время паузы — retrying, повтор удался — saved. Лишних запросов после этого нет.');
    },
    failed: async solution => {
      const once = await autosaved(solution, [[0, 'А', { title: 'x' }], [1000, 'А', { status: 'DONE' }], [1050, 'Б', { title: 'счёт' }]], { answers: ['400'] });
      same([once.sent, once.states, once.errors], [['А {"title":"x"} 300', 'А {"status":"DONE","title":"x"} 1300', 'Б {"title":"счёт"} 1350'], ['0 А: saving', '400 А: failed', '1000 А: saving', '1050 Б: saving', '1400 А: saved', '1450 Б: saved'], ['400']], 'Такой отказ сам не пройдёт: повторов нет, причина в состоянии. Следующая правка отправляет и прежнее, очередь жива.');
      const out = await autosaved(solution, [[0, 'А', { title: 'письмо' }]], { answers: ['503', '503', '503'] });
      same([out.sent.length, out.states.at(-1), out.errors.at(-1)], [3, '2100 А: failed', '503'], 'Первая попытка и два повтора. Дальше — failed: ждать больше нечего.');
    },
    again: async solution => {
      const { sent, states } = await autosaved(solution, [[0, 'А', { title: 'письмо' }], [350, 'А', { status: 'DONE' }], [1500, autosave => { autosave.retry('А'); autosave.retry('А'); }], [2500, autosave => { autosave.retry('А'); autosave.retry('Б'); }]], { answers: ['400', '400'] });
      same(sent, ['А {"title":"письмо"} 300', 'А {"status":"DONE","title":"письмо"} 650', 'А {"status":"DONE","title":"письмо"} 1800'], 'retry отправляет всё несохранённое, двойное нажатие — один запрос. Нечего отправлять — запроса нет.');
      same([states.at(-1), states.some(line => line.includes('Б'))], ['1900 А: saved', false], 'retry для сохранённой или незнакомой записи состояния не меняет.');
    },
    unsaved: async solution => {
      const { states } = await autosaved(solution, [[0, 'А', { title: 'x' }], [10, 'Б', { title: 'счёт' }], [20, 'сколько'], [405, 'сколько'], [600, 'сколько'], [700, 'Б', { title: 'счета' }], [710, 'сколько']], { answers: ['400'] });
      same(states.filter(line => line.includes('не сохранено')), ['20 не сохранено 2', '405 не сохранено 2', '600 не сохранено 1', '710 не сохранено 2'], 'Считаются записи, которые сервер не подтвердил: и saving, и failed.');
    },
    statuses: async solution => {
      const { autosave, http, after, to } = await issueAutosave(solution), refusals = [0, 502, 503, 504, 400, 403, 404, 500], id = status => `ISS-${String(refusals.indexOf(status) + 1).padStart(3, '0')}`;
      for (const status of refusals) autosave.change(id(status), { title: `Отказ ${status}` }); same(http.requests.length, 0, 'Сразу после правки запроса ещё нет.'); await after(450);
      same(http.requests.map(({ method, path, body }) => [method, path, body]).sort((a, b) => a[1].localeCompare(b[1])), refusals.map(status => ['PATCH', `/api/issues/${id(status)}`, { title: `Отказ ${status}` }]), 'Каждая заявка — свой PATCH с изменёнными полями.');
      for (const status of refusals) { const entry = to(id(status)); if (status) entry.fail(status, 'отказ'); else entry.offline(); }
      same(refusals.map(status => [status, autosave.states().get(id(status))?.kind]), refusals.map(status => [status, [0, 502, 503, 504].includes(status) ? 'retrying' : 'failed']), 'Связь и перегруженный сервер — временное. Остальное само не пройдёт.');
    },
    leave: async solution => {
      const { autosave, http, after } = await issueAutosave(solution); same(leaving(), false, 'Ничего не меняли: вкладка закрывается без вопросов.');
      autosave.change('ISS-001', { status: 'DONE' }); same(leaving(), true, 'Правка ещё не ушла: браузер должен переспросить.'); await after(450); same(leaving(), true, 'Запрос идёт — тоже.');
      http.last().fail(400, 'отказ'); same(leaving(), true, 'Не сохранилось — тем более.'); autosave.retry('ISS-001'); await after(450); http.last().answer(); same(leaving(), false, 'Всё принято: спрашивать не о чем.');
    },
    online: async solution => {
      const { autosave, http, after, to } = await issueAutosave(solution); autosave.change('ISS-001', { title: 'Первая правка' }); autosave.change('ISS-002', { title: 'Вторая правка' }); await after(450);
      to('ISS-002').answer(); to('ISS-001').fail(404, 'отказ'); same([autosave.states().get('ISS-001')?.kind, autosave.states().get('ISS-002')?.kind], ['failed', 'saved'], 'Одна заявка не сохранилась, вторая сохранена.');
      window.dispatchEvent(new Event('online')); await after(450); same(http.waiting().map(({ path, body }) => [path, body]), [['/api/issues/ISS-001', { title: 'Первая правка' }]], 'Связь вернулась: несохранённое уходит само, сохранённое — нет.');
    },
    board: async solution => {
      need(solution, 'Board'); const { provideHttpClient } = await import('@angular/common/http'), http = await server(), view = await render(solution.Board, { providers: [provideHttpClient(), http.providers] }), title = () => view.all('tbody input')[0];
      await tick(); await view.stable(); same([view.text('.total'), view.all('tbody tr').length], ['Всё сохранено', 6], 'Доска загрузилась.'); const count = http.requests.length;
      for (const text of ['Но', 'Нов', 'Новое название']) await view.type(title(), text); same([view.text('.total'), view.texts('.state')[0], http.requests.length], ['Не сохранено: 1', 'Сохраняем…', count], 'Набираем название: видно, что оно ещё не сохранено.');
      await new Promise(done => setTimeout(done, 500)); await view.stable(); same([view.text('.total'), view.texts('.state')[0], http.requests.slice(count).map(({ body }) => body), title().value], ['Всё сохранено', 'Сохранено', [{ title: 'Новое название' }], 'Новое название'], 'Пауза прошла: одна запись, поле на месте.');
    },
  }, 'autosave.ts', ['autosave.ts', 'issue-autosave.ts'], { library: ['board.ts'] }),
};
