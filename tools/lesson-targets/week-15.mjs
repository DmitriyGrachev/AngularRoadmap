import { assertUiTypes } from '../type-check.mjs';
import { frozen, need, ok, same, unchanged } from './define.mjs';
import { component, render, service, testing, visit } from './render.mjs';

const people = (olga, ivan, anna) => ({ Ольга: olga, Иван: ivan, Анна: anna });
const who = store => Object.fromEntries(store.tasks().map(({ id, person }) => [id, person]));
/** The same promises for the learner's own class and for the store of the library. */
const plan = (prefix, name) => ({
  [`${prefix}-commands`]: async solution => {
    need(solution, name); const store = await service(solution[name], solution[name]), before = store.tasks();
    same([store.minutes(), store.refusal(), store.canUndo(), store.canRedo()], [people(60, 210, 0), '', false, false], 'Начальный план: минуты посчитаны по задачам, отказа нет, отменять нечего.');
    store.assign('t3', 'Анна'); same([who(store).t3, store.minutes()], ['Анна', people(60, 210, 30)], 'Задачу взяли: сумма минут изменилась сама.');
    same(before.find(task => task.id === 't3').person, null, 'Прежний массив задач не изменён: на нём держится отмена.');
    store.assign('t1', null); store.assign('t2', 'Ольга'); same([who(store).t1, store.minutes()], [null, people(120, 90, 30)], 'null освобождает задачу. Передача от Ивана Ольге меняет две суммы.');
  },
  [`${prefix}-limit`]: async solution => {
    const store = await service(solution[name], solution[name]), before = store.tasks();
    store.assign('t5', 'Иван'); same([store.refusal(), who(store).t5, store.minutes().Иван], ['Иван: свободно 30 мин, а нужно 90.', null, 210], 'У Ивана 210 минут из 240. Задача на 90 минут не назначена, причина названа.');
    ok(store.tasks() === before && !store.canUndo(), 'Отказ — не шаг: план прежний, отменять нечего.');
    store.assign('t3', 'Иван'); same([store.refusal(), store.minutes().Иван], ['', 240], 'Ровно 240 минут — можно. Удачная команда убирает прежний отказ.');
    store.assign('t5', 'Иван'); store.undo(); same([store.refusal(), store.minutes().Иван], ['', 210], 'Отмена тоже убирает отказ.');
  },
  [`${prefix}-history`]: async solution => {
    const store = await service(solution[name], solution[name]), at = () => [who(store).t3, who(store).t5, store.canUndo(), store.canRedo()];
    store.assign('t3', 'Анна'); store.assign('t5', 'Анна'); store.assign('t5', 'Анна'); store.assign('нет такой', 'Анна');
    store.undo(); same(at(), ['Анна', null, true, true], 'Отменён последний шаг. Повторное назначение того же человека и неизвестная задача шагами не были.');
    store.undo(); same(at(), [null, null, false, true], 'Отменены оба шага.'); store.undo(); same(at(), [null, null, false, true], 'Отменять больше нечего: ничего не происходит.');
    store.redo(); store.redo(); store.redo(); same(at(), ['Анна', 'Анна', true, false], 'Вернули оба шага, третий возврат ничего не делает.');
    store.undo(); store.assign('t6', 'Ольга'); same([at(), who(store).t6], [['Анна', null, true, false], 'Ольга'], 'Новое действие после отмены: вернуть отменённое уже нельзя.');
    for (let step = 0; step < 30; step++) store.assign('t3', step % 2 ? 'Анна' : null); let steps = 0; while (store.canUndo() && steps < 50) { store.undo(); steps++; }
    same(steps, 20, 'Назад помнятся последние двадцать шагов, а не вся смена.');
  },
});

/** What the browser history gets: a new entry or a replaced one. */
async function history(view) {
  const { Location } = await import('@angular/common'), location = view.inject(Location), log = [];
  for (const [method, name] of [['go', 'новая'], ['replaceState', 'замена']]) {
    const original = location[method].bind(location);
    location[method] = (url, ...rest) => { log.push(`${name}: ${decodeURIComponent(url)}`); return original(url, ...rest); };
  }
  return log;
}
const strange = ['', ' ', ' сигма ', 'phone', 'PHONE', 'fax', '1e2', '0x10', '0', '-1', '01', '7', ' 7', '7.0', '1000000', 'cheap', 'а&б=в+г', '%20', '__proto__'];
async function catalog(solution, url) {
  const { core } = await testing(), Start = core.Component({ selector: 'start-page', template: '' })(class {});
  return visit([{ path: '', pathMatch: 'full', component: Start }, ...solution.routes], url);
}
const address = view => decodeURIComponent(view.url());

const notice = (id, read = false) => ({ id, text: `Уведомление ${id}`, read });
/** A server of notices that answers when the check says so. `calls` keeps every started request. */
async function fakeNotices() {
  const { Observable } = await import('rxjs'), calls = [];
  const request = kind => ids => new Observable(subscriber => {
    const call = { kind, ids, state: 'ждёт', answer(value) { call.state = 'отвечен'; subscriber.next(value); subscriber.complete(); }, fail(message = 'Сервер не отвечает.') { call.state = 'отказ'; subscriber.error(new Error(message)); } };
    calls.push(call); return () => { if (call.state === 'ждёт') call.state = 'отменён'; };
  });
  return { calls, list: request('list'), read: request('read'), readAll: request('all') };
}
/** The page over a real store. Without effects only the reducer and the selectors work. */
async function notices(solution, { effects = true, items = [notice('n1'), notice('n2'), notice('n3', true), notice('n4')] } = {}) {
  need(solution, 'NoticesPage', 'NoticesActions', 'NoticesApi', 'noticesFeature', 'noticesProviders');
  const { provideState, provideStore, ScannedActionsSubject, Store } = await import('@ngrx/store'), { TestBed } = await testing(), api = await fakeNotices(), log = [];
  const view = await render(solution.NoticesPage, { providers: [{ provide: solution.NoticesApi, useValue: api }, provideStore(), ...effects ? solution.noticesProviders : [provideState(solution.noticesFeature)]] });
  const store = TestBed.inject(Store); TestBed.inject(ScannedActionsSubject).subscribe(action => log.push(action));
  Object.assign(view, {
    api, log, calls: kind => api.calls.filter(call => call.kind === kind),
    async dispatch(action) { store.dispatch(action); await view.stable(); },
    async done(call, value) { call.answer(value); await view.stable(); },
    async failed(call, message) { call.fail(message); await view.stable(); },
    arrive: id => view.dispatch(solution.NoticesActions.noticeArrived({ notice: notice(id) })),
    count: () => Number(view.text('.unread')),
    fresh: () => view.all('.notices li').filter(line => line.querySelector('.read')).map(line => line.querySelector('span').textContent.replace('Уведомление ', '')),
  });
  if (items) { if (effects) await view.done(api.calls[0], items); else await view.dispatch(solution.NoticesActions.listLoaded({ items })); }
  return view;
}

export const week15 = {
  'w15-01-ex1': component({
    rules: solution => {
      need(solution, 'assign', 'minutesOf', 'TASKS'); const { assign, minutesOf, TASKS } = solution;
      same([minutesOf(TASKS), minutesOf([])], [people(60, 210, 0), people(0, 0, 0)], 'minutesOf: у каждого человека есть число, даже если задач нет.');
      const next = unchanged(tasks => assign(tasks, 't3', 'Анна'), structuredClone(TASKS), 'assign не меняет исходный план.');
      ok(Array.isArray(next) && next !== TASKS && next.find(task => task.id === 't3').person === 'Анна', 'assign возвращает новый план.');
      ok(assign(TASKS, 't2', 'Иван') === TASKS && assign(TASKS, 'нет такой', 'Анна') === TASKS && assign(TASKS, 't3', null) === TASKS, 'Менять нечего — assign возвращает тот же массив, а не копию: по нему видно, что шага не было.');
      same(assign(TASKS, 't6', 'Иван'), 'Иван: свободно 30 мин, а нужно 60.', 'Перегруз — строка с причиной.');
    },
    history: solution => {
      need(solution, 'start', 'change', 'undo', 'redo'); const { change, redo, start, undo } = solution;
      const first = frozen(start('а')), third = frozen(change(frozen(change(first, 'б')), 'в'));
      same(third, { past: ['а', 'б'], present: 'в', future: [] }, 'change складывает прежнее состояние в past.');
      const back = frozen(undo(third)); same([back, undo(frozen(undo(back)))], [{ past: ['а'], present: 'б', future: ['в'] }, { past: [], present: 'а', future: ['б', 'в'] }], 'undo переносит нынешнее состояние в future.');
      same([redo(back), change(back, 'г')], [third, { past: ['а', 'б'], present: 'г', future: [] }], 'redo возвращает, новое действие очищает future.');
      ok(undo(first) === first && redo(first) === first && change(first, 'а') === first, 'Нет шага — тот же самый объект.');
    },
    ...plan('own', 'Plan'),
    ...plan('store', 'PlanStore'),
    closed: async (solution, context) => {
      const store = await service(solution.Plan, solution.Plan), open = ['tasks', 'minutes', 'refusal', 'canUndo', 'canRedo'].filter(name => 'set' in store[name]);
      same(open, [], 'Эти поля Plan можно записать снаружи, минуя команды: отдавайте computed или asReadonly().');
      await assertUiTypes(context, `
        import { inject } from '@angular/core';
        import { patchState } from '@ngrx/signals';
        import { Plan } from './plan';
        import { PlanStore } from './plan.store';
        import type { PlanView } from './tasks';
        const views: PlanView[] = [inject(Plan), inject(PlanStore)];
        const store = inject(PlanStore);
        // @ts-expect-error: Состояние PlanStore меняют только его методы. Не отключайте protectedState.
        patchState(store, { refusal: '' });
        // @ts-expect-error: Массив задач только для чтения.
        store.tasks().push(store.tasks()[0]);
      `);
    },
    single: async solution => {
      const { getState } = await import('@ngrx/signals'), store = await service(solution.PlanStore, solution.PlanStore);
      same(Object.keys(getState(store)).toSorted(), ['history', 'refusal'], 'В состоянии PlanStore только history и refusal. Минуты и признаки вычисляются.');
    },
  }, 'plan.ts', ['rules.ts', 'history.ts', 'plan.ts', 'plan.store.ts'], { library: ['tasks.ts'] }),

  'w15-02-ex1': component({
    fields: solution => {
      need(solution, 'text', 'oneOf', 'someOf', 'page'); const { oneOf, page, someOf, text } = solution, sizes = oneOf(['s', 'm', 'l']), tags = someOf(['a', 'b', 'c']);
      same([[], [' сигма '], ['а', 'б']].map(text().read), ['', 'сигма', 'а'], 'text().read: пробелы по краям не важны, нет параметра — пустая строка.');
      same(['', '  ', ' сигма '].map(text().write), [[], [], ['сигма']], 'text().write: пустой текст в адрес не пишут.');
      same([[], ['m'], ['M'], ['xl'], ['l', 'm']].map(sizes.read), ['s', 'm', 's', 's', 'l'], 'oneOf().read: непонятное значение становится обычным, первым в списке.');
      same(['s', 'l'].map(sizes.write), [[], ['l']], 'oneOf().write: обычное значение в адрес не пишут.');
      same([[], ['c', 'a', 'c', 'x'], ['b']].map(tags.read), [[], ['a', 'c'], ['b']], 'someOf().read: без повторов, без чужих значений, в порядке списка.');
      same([[], ['c', 'a', 'c']].map(tags.write), [[], ['a', 'c']], 'someOf().write: тоже без повторов и в порядке списка.');
      same([[], ['7'], ['1'], ['999999'], ['1000000'], ['0'], ['-1'], ['01'], ['1.5'], ['1e2'], ['0x10'], [' 7'], ['']].map(page().read), [1, 7, 1, 999999, 1, 1, 1, 1, 1, 1, 1, 1, 1], 'page().read: только целое от 1 до 999999, записанное обычными цифрами. Number("1e2") — это 100.');
      same([1, 7].map(page().write), [[], ['7']], 'page().write: первую страницу в адрес не пишут.');
    },
    laws: async solution => {
      need(solution, 'address', 'catalogAddress'); const { convertToParamMap } = await import('@angular/router'), { catalogAddress } = solution;
      same(catalogAddress.write({ kind: ['phone', 'laptop'], page: 1 }), { kind: ['laptop', 'phone'], page: null }, 'address().write пишет только переданные поля. null вместо обычного значения убирает параметр.');
      const params = values => convertToParamMap(Object.fromEntries(Object.entries(values).filter(([, value]) => value)));
      for (let step = 0; step < 400; step++) {
        const pick = shift => strange[(step * (shift + 1) + shift * 7) % strange.length], raw = { q: pick(0), kind: [pick(1), pick(2), 'laptop'], sort: pick(3), page: pick(4) };
        const value = catalogAddress.read(convertToParamMap(raw)), written = catalogAddress.write(value);
        same(Object.keys(value).toSorted(), ['kind', 'page', 'q', 'sort'], 'catalogAddress описывает четыре параметра: q, kind, sort, page.');
        same(catalogAddress.read(params(written)), value, `Прочитали, записали, прочитали снова — получилось другое. Начальный адрес: ${JSON.stringify(raw)}.`);
        same(catalogAddress.write(catalogAddress.read(params(written))), written, `Одно состояние — один адрес. Начальный адрес: ${JSON.stringify(raw)}.`);
      }
    },
    types: async (solution, context) => assertUiTypes(context, `
      import { address, oneOf, page, someOf, text } from './address';
      import { catalogAddress } from './catalog-address';
      import type { CatalogQuery } from './items';
      const shirts = address({ size: oneOf(['s', 'm']), tags: someOf(['new', 'sale']), q: text(), page: page() });
      const values = shirts.read(null!);
      const size: 's' | 'm' = values.size;
      const tags: readonly ('new' | 'sale')[] = values.tags;
      const numbers: number = values.page;
      const query: CatalogQuery = catalogAddress.read(null!);
      // @ts-expect-error: Размера xl в описании нет.
      shirts.write({ size: 'xl' });
      // @ts-expect-error: Параметра colour в описании нет.
      shirts.write({ colour: 'red' });
      // @ts-expect-error: Номер страницы — число.
      shirts.write({ page: '2' });
    `),
    open: async solution => {
      need(solution, 'routes', 'tidy'); const view = await catalog(solution, '/catalog?q=б%2Fу&kind=phone&kind=monitor&sort=cheap&page=1');
      same([view.find('[name=q]').value, view.all('[name=kind]').filter(box => box.checked).map(box => box.value), view.find('select').value], ['б/у', ['monitor', 'phone'], 'cheap'], 'По прямой ссылке все поля показывают то, что в адресе.');
      same([view.text('.total'), view.texts('.name').slice(0, 2)], ['Найдено: 6', ['Телефон Сигма б/у', 'Телефон Сигма мини б/у']], 'Список отобран и упорядочен по адресу.');
      await view.go('/catalog?kind=printer&page=9'); same([view.text('.total'), view.all('.last').length], ['Найдено: 6', 1], 'Адрес сменился, а компонент остался тем же: берите параметры из потока, а не из snapshot.');
    },
    change: async solution => {
      const view = await catalog(solution, '/catalog?compare=phone-1a&page=2&compare=phone-2a');
      await view.click('[value=phone]'); same(address(view), '/catalog?compare=phone-1a&compare=phone-2a&kind=phone', 'Новый отбор начинается с первой страницы. Параметр compare — чужой, оба его значения на месте.');
      await view.click('[value=laptop]'); await view.click('[value=phone]'); same(address(view), '/catalog?compare=phone-1a&compare=phone-2a&kind=laptop', 'Второе нажатие убирает только свой вид.');
      await view.click('.next'); same([address(view), view.text('.pages span')], ['/catalog?compare=phone-1a&compare=phone-2a&kind=laptop&page=2', 'Страница 2 из 2'], 'Переход по страницам не трогает отбор.');
      await view.click('.prev'); await view.click('.compare'); same(address(view), '/catalog?compare=phone-1a&compare=phone-2a&compare=laptop-3a&kind=laptop', 'Первую страницу в адрес не пишут, сравнение живёт рядом.');
      await view.click('.reset'); same([address(view), view.text('.total')], ['/catalog?compare=phone-1a&compare=phone-2a&compare=laptop-3a', 'Найдено: 36'], '«Сбросить» убирает свои параметры и оставляет чужие.');
    },
    tidy: async solution => {
      const view = await catalog(solution, '/'), log = await history(view);
      await view.go('/catalog?q=%20сигма%20&kind=phone&kind=fax&kind=phone&sort=random&page=1e2&compare=x&compare=y');
      same(address(view), '/catalog?q=сигма&kind=phone&compare=x&compare=y', 'Непонятное исправлено, повторы и обычные значения убраны, чужое не тронуто.');
      await view.back(); same(address(view), '/', '«Назад» возвращает на прошлую страницу. Если нет — испорченный адрес остался в истории, и человек заперт в каталоге.');
      log.length = 0; await view.go('/catalog?kind=phone&page=2&sort=name'); await view.go('/catalog?kind=phone&kind=phone');
      same([address(view), log], ['/catalog?kind=phone', ['новая: /catalog?kind=phone&page=2', 'новая: /catalog?kind=phone']], 'Адрес исправлен до показа страницы. Если второй переход остался прежним, проверка не сработала при смене одних параметров: см. runGuardsAndResolvers.');
      log.length = 0; await view.go('/catalog?sort=dear&kind=phone'); same(log, ['новая: /catalog?sort=dear&kind=phone'], 'Порядок параметров смысла не меняет: такой адрес исправлять не нужно.');
    },
    history: async solution => {
      const view = await catalog(solution, '/catalog'), log = await history(view);
      await view.click('[value=phone]'); await view.type('select', 'dear'); same(log, ['новая: /catalog?kind=phone', 'новая: /catalog?kind=phone&sort=dear'], 'Каждый выбор — новая запись в истории.');
      await view.back(); same([address(view), view.find('select').value, view.find('[value=phone]').checked], ['/catalog?kind=phone', 'name', true], '«Назад» отменяет последний выбор, поля это показывают.');
      await view.back(); same([address(view), view.find('[value=phone]').checked, view.text('.total')], ['/catalog', false, 'Найдено: 36'], 'И предыдущий.');
    },
    typing: async solution => {
      const view = await catalog(solution, '/catalog?kind=phone&page=2'), log = await history(view), field = view.find('[name=q]'), pause = async time => { await new Promise(done => setTimeout(done, time)); await view.stable(); };
      for (const text of ['с', 'си', 'сигма ']) { await view.type(field, text); await pause(60); }
      same(log, [], 'Пока человек печатает, адрес не меняется.'); await pause(400);
      same(log, ['замена: /catalog?kind=phone&q=сигма'], 'После паузы 300 мс — одна замена записи (replaceUrl), с первой страницы.');
      same(field.value, 'сигма ', 'В адресе текст без пробела, но в поле пробел остаётся: человек собирался печатать дальше.');
      await view.type(field, 'сигма мини'); await view.click('.reset'); same([address(view), field.value], ['/catalog', ''], '«Сбросить» очищает и поле.'); await pause(400);
      same([address(view), field.value], ['/catalog', ''], 'Текст, набранный перед самым сбросом, вернулся через 300 мс.');
      await view.type(field, 'кадр'); await view.click('.reset'); await pause(400); same([address(view), field.value], ['/catalog', ''], 'Здесь адрес от сброса не изменился: искать ещё не начали. Поле всё равно очищено.');
      await view.go('/catalog?q=лист'); same(field.value, 'лист', 'Поле следует за адресом.');
      await view.type(field, 'кадр'); await pause(400); await view.back(); same([address(view), field.value], ['/catalog', ''], '«Назад» ведёт к состоянию до поиска, поле — тоже.');
    },
  }, 'catalog.ts', ['address.ts', 'catalog-address.ts', 'catalog.ts', 'routes.ts'], { library: ['items.ts'] }),

  'w15-03-ex1': component({
    retry: async solution => {
      const view = await notices(solution, { items: null });
      same([view.calls('list').length, view.all('.loading').length], [1, 1], 'Открытие страницы — одно событие и один запрос.');
      for (const attempt of [1, 2]) {
        await view.failed(view.calls('list').at(-1)); same(view.text('.message'), 'Сервер не отвечает.', 'Причина отказа видна.');
        await view.click('.retry'); same(view.calls('list').length, attempt + 1, `Отказ номер ${attempt}: «Повторить» не отправил запрос. Поток эффекта закончился вместе с первой ошибкой: ловите её внутри, у самого запроса.`);
      }
      await view.done(view.calls('list').at(-1), [notice('n1')]); same([view.count(), view.fresh(), view.text('.message')], [1, ['n1'], ''], 'Третья попытка удалась: список на месте, сообщения нет.');
    },
    quick: async solution => {
      const view = await notices(solution); for (const line of [0, 0, 0]) await view.click(view.all('.read')[line]);
      // Together or one after another: both are fine here, so the next answer goes to whoever waits.
      for (const step of [1, 2, 3]) { const waiting = view.calls('read').find(call => call.state === 'ждёт'); if (waiting) await view.done(waiting); }
      same(view.calls('read').map(call => [call.ids, call.state]), [['n1', 'отвечен'], ['n2', 'отвечен'], ['n4', 'отвечен']], 'Три отметки подряд — три сохранения, и ни одно не отменяет и не пропускает соседнее.');
      same([view.count(), view.fresh()], [0, []], 'Все три прочитаны.');
    },
    rollback: async solution => {
      const view = await notices(solution); await view.click('.read'); await view.click('.read'); same([view.count(), view.fresh()], [1, ['n4']], 'Отметка видна сразу, до ответа сервера.');
      await view.failed(view.calls('read')[0], 'Нет связи.'); same([view.count(), view.fresh(), view.text('.message')], [2, ['n1', 'n4'], 'Нет связи.'], 'Отказ вернул новым только своё уведомление.');
      await view.done(view.calls('read')[1]); same(view.fresh(), ['n1', 'n4'], 'Удача второго запроса первого не касается.');
      await view.click('.read'); same(view.text('.message'), '', 'Следующее действие человека убирает прежнее сообщение.');
    },
    count: async solution => {
      const view = await notices(solution); same(view.count(), 3, 'Новых три из четырёх.'); await view.arrive('n5'); same([view.count(), view.fresh()[0]], [4, 'n5'], 'Пришло новое уведомление, а число прежнее.');
      await view.type('.only-unread', true); same([view.count(), view.all('.notices li').length], [4, 4], 'Число не зависит от фильтра.');
      const state = solution.noticesFeature.reducer(undefined, { type: 'начало' }), numbers = Object.keys(state).filter(key => typeof state[key] === 'number');
      same(numbers, [], 'Число новых вычисляется по списку. Пока оно лежит в состоянии рядом со списком, каждое новое событие может забыть его поправить.');
    },
    all: async solution => {
      const view = await notices(solution); await view.click('.read-all');
      same(view.calls('all').map(call => call.ids), [['n1', 'n2', 'n4']], 'Один запрос с номерами новых. Пришёл пустой список? Эффект видит состояние уже после reducer, где новых нет: номера кладут в само событие.');
      same([view.count(), view.fresh(), view.find('.read-all').disabled, view.calls('read').length], [0, [], true, 0], 'Экран меняется сразу. Когда новых нет, кнопка недоступна.');
      await view.arrive('n5'); await view.done(view.calls('all')[0]); same([view.fresh(), view.find('.read-all').disabled], [['n5'], false], 'Уведомление пришло после нажатия: его никто не читал.');
    },
    'all-rollback': async solution => {
      const view = await notices(solution); await view.click('.read'); await view.click('.read-all'); await view.arrive('n5'); await view.done(view.calls('read')[0]);
      await view.failed(view.calls('all')[0], 'Нет связи.');
      same([view.fresh(), view.count(), view.text('.message')], [['n5', 'n2', 'n4'], 3, 'Нет связи.'], 'Отказ возвращает только то, что отметила эта кнопка: n1 прочитали отдельно, n3 — ещё раньше.');
    },
    'all-twice': async solution => {
      const view = await notices(solution); await view.click('.read-all'); await view.arrive('n5'); await view.click('.read-all');
      const [first, second] = view.calls('all'); if (second && first.state === 'ждёт') await view.done(second); // the answers may come in another order
      await view.failed(first); if (!second && view.calls('all')[1]) await view.done(view.calls('all')[1]);
      same(view.calls('all').map(call => [call.ids, call.state]), [[['n1', 'n2', 'n4'], 'отказ'], [['n5'], 'отвечен']], 'Второе нажатие уже изменило экран, значит и запрос нужен: switchMap отменил бы первый, exhaustMap промолчал бы о втором.');
      same(view.fresh(), ['n1', 'n2', 'n4'], 'Каждый ответ отвечает за свои номера.');
    },
    events: async solution => {
      const view = await notices(solution, { effects: false }); view.log.length = 0;
      await view.click('.read'); await view.click('.read-all'); same([view.api.calls.length, view.fresh(), view.log.length], [0, [], 2], 'Эффекты отключены. Страница по-прежнему меняется: одно нажатие — одно событие, а серверу она сама не пишет.');
      ok(view.log.every(action => JSON.stringify(JSON.parse(JSON.stringify(action))) === JSON.stringify(action)), 'В событии только данные: никаких функций и Date.');
    },
    pure: solution => {
      const { NoticesActions, noticesFeature: { reducer, selectVisible, name } } = solution, start = reducer(undefined, { type: 'начало' });
      const loaded = frozen(reducer(frozen(start), NoticesActions.listLoaded({ items: frozen([notice('n1'), notice('n2', true)]) })));
      ok(reducer(loaded, { type: 'чужое событие' }) === loaded, 'Незнакомое событие возвращает то же самое состояние.');
      const read = frozen(reducer(loaded, NoticesActions.noticeRead({ id: 'n1' })));
      same([loaded.items[0].read, read.items[0].read], [false, true], 'Reducer возвращает новое состояние и не меняет прежнее.'); ok(read.items[1] === loaded.items[1], 'Соседние уведомления остались теми же объектами.');
      const at = state => ({ [name]: state }), unread = frozen(reducer(loaded, NoticesActions.filterChanged({ filter: 'unread' })));
      ok(selectVisible(at(unread)) === selectVisible(at(frozen({ ...unread, message: 'другое' }))), 'Сменилось только сообщение, а список собран заново. createSelector пересчитывает, когда меняются его входы: берите узкие.');
    },
  }, 'notices-page.ts', ['notices.actions.ts', 'notices.feature.ts', 'notices.effects.ts', 'notices-page.ts'], { library: ['notices.api.ts', 'notices.providers.ts'] }),
};
