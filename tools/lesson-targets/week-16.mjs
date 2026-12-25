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
};
