// Week 16: stage 8 of the learner's tracker. The list shows what it remembers, refreshes itself and lets the person change statuses without waiting.
import { violations } from './axe.mjs';
import { ok, same, tick } from './define.mjs';
import { showTab, withEvents } from './events.mjs';
import { component } from './render.mjs';
import { ownSpecs, specSuite } from './suites.mjs';
import { stage3 } from './week-11.mjs';
import { stage7 } from './week-15-tracker.mjs';

export const app = file => `src/app/${file}`;
const spec = { depth: 2 }, LIST = '/api/issues', EVENTS = '/api/events', PAUSE = 540;
export const issue = id => `/api/issues/ISS-${String(id).padStart(3, '0')}`;
export const lost = () => document.activeElement === document.body || document.activeElement === null;

/** The tracker with its connection to the server events. `settle` waits until the pause between two background readings is over. */
export const live = action => solution => withEvents(async events => {
  showTab(true);
  try {
    return await action(async (url, options) => {
      const view = await stage3(solution, url, options), settle = async (ms = PAUSE) => { await tick(ms); await view.stable(); };
      const line = id => view.all('.issue-line').find(row => row.querySelector('.issue-row')?.textContent.includes(id)) ?? (() => { throw new Error(`В списке нет строки ${id}. Сейчас там: ${view.ids().join(', ')}.`); })();
      const words = element => element?.textContent.replace(/\s+/g, ' ').trim() ?? '';
      return Object.assign(view, {
        settle, line, busy: () => view.shown('.loading', '.updating', '[aria-busy=true]', '.outdated', '.failed', '.news'),
        row: id => ({ status: words(line(id).querySelector('.issue-row .status')), title: words(line(id).querySelector('.issue-title')), chosen: line(id).querySelector('.quick-status')?.value, mark: words(line(id).querySelector('.save-state')), moved: words(line(id)).includes('Больше не на этой странице') }),
        mark: () => words(view.all('.save-state')[0]), has: selector => view.all(selector).length > 0,
        asks: path => view.http.waiting().filter(entry => entry.method === 'GET' && entry.path === path), patches: () => view.http.waiting().filter(entry => entry.method === 'PATCH'),
        async choose(id, status) { const field = line(id).querySelector('.quick-status'); if (!field) throw new Error(`В строке ${id} нет .quick-status.`); field.focus(); await view.type(field, status); await settle(5); },
        /** The connection is open and everything on the page is read. */
        async online(...paths) { events.last().accept(); await settle(); for (const path of [...paths, '/api/summary']) if (view.asks(path).length) await view.answer(path); await settle(); },
        /** Somebody else has changed the data; the server tells about it. */
        colleague(method, path, body) { const { status, body: saved } = view.http.model.respond({ method, path, query: {}, body }); if (status >= 400) throw new Error('Проверка устарела: сервер отказал коллеге.'); return saved; },
        async tell(id = 'ISS-001', kind = 'changed') { events.last().send('issue', { kind, id }); await settle(5); },
        reply: async (entry, given) => { entry.answer(given); await settle(5); },
      });
    }, events);
  } finally { showTab(true); }
});
/** Checks of the earlier stages know nothing about events: the connection stays silent. */
const quietly = checks => Object.fromEntries(Object.entries(checks).map(([name, check]) => [name, (...given) => withEvents(() => check(...given))]));

const { own, accepts, write, ...earlier } = Object.fromEntries(Object.entries(stage7['w15-workshop-ex1'].checks).filter(([name]) => !name.startsWith('catches-')));

export const stage8 = {
  'w16-workshop-ex1': component({
    ...quietly(earlier),
    write: live(async open => {
      const view = await open('/issues/ISS-004'), disabled = () => view.all('.actions button').map(button => button.disabled); await view.answer(issue(4)); await view.answer('/api/summary');
      same([view.text('.meta .status'), disabled()], ['В работе', [false, true, false]], 'Текущий статус выбрать нельзя.');
      await view.press('Открыта'); same([view.writes(), view.text('.meta .status'), disabled(), view.mark()], [[['PATCH', issue(4), { status: 'OPEN' }]], 'Открыта', [true, false, false], 'Сохраняем…'], 'Новый статус виден сразу, запрос уже ушёл, в .save-state «Сохраняем…». Обещание этапа 2 об отключённых кнопках отменено.');
      await view.reply(view.patches()[0]); same([view.text('.meta .status'), view.mark()], ['Открыта', ''], 'Сервер подтвердил: статус тот же, в .save-state пусто. Прежний статус не мелькает, пока заявку перечитывают.');
      await view.answer('/api/summary'); same(view.text('.open-count'), 'Открыто: 16', 'После записи счётчик спрашивают заново.');
    }),
    'cache-list': live(async open => {
      const view = await open('/issues?status=OPEN'); await view.answer(LIST); const before = view.ids(), requests = () => view.asked().length;
      await view.go('/issues/ISS-031'); await view.answer(issue(31)); view.colleague('POST', LIST, { title: 'Новая от коллеги', description: '', priority: 'LOW' });
      const asked = requests(); await view.go('/issues?status=OPEN');
      same([view.ids(), await view.busy(), requests() - asked], [before, ['.updating'], 1], 'Вернулись к отбору, который уже видели: прежние строки на экране сразу, рядом .updating, новый ответ уже запрошен.');
      await view.answer(LIST); same([view.ids().slice(0, 2), await view.busy()], [['ISS-033', before[0]], []], 'Первый ответ после открытия показывают целиком, без .news и кнопок.');
      await view.go('/issues?status=DONE'); same(await view.busy(), ['[aria-busy=true]'], 'Этого отбора ещё не было: прежние строки видны, но помечены aria-busy, как на этапе 2.'); await view.answer(LIST);
      await view.back(); same([view.ids()[0], await view.busy()], ['ISS-033', ['.updating']], 'Другой отбор и «Назад»: у каждого отбора своя память.');
    }),
    'cache-outdated': live(async open => {
      const view = await open('/issues?priority=HIGH'); await view.answer(LIST); const before = view.ids(); await view.go('/saved'); await view.go('/issues?priority=HIGH'); await view.fail(LIST, 503, 'Сервер перегружен.');
      same([view.ids(), await view.busy(), view.text('.outdated').includes('Сервер перегружен.')], [before, ['.outdated'], true], 'Обновить не вышло: строки остаются, причина в .outdated. .failed здесь не нужен.');
      await view.click('.outdated .retry'); same([view.ids(), await view.busy(), lost()], [before, ['.updating'], false], '«Повторить» спрашивает ещё раз, строки на месте. Кнопка исчезла, фокус — нет.');
      await view.answer(LIST); same(await view.busy(), [], 'Ответ пришёл: причин для беспокойства нет.');
    }),
    'cache-issue': live(async open => {
      const view = await open('/issues/ISS-003'); await view.answer(issue(3)); const title = view.text('h1'); await view.go('/issues'); await view.answer(LIST); view.colleague('PATCH', issue(3), { title: 'Фильтр помнит выбор' });
      await view.go('/issues/ISS-003'); same([view.text('h1'), await view.busy(), view.asks(issue(3)).length], [title, ['.updating'], 1], 'Заявку уже открывали: она на экране сразу, рядом .updating, новый ответ запрошен.');
      await view.answer(issue(3)); same([view.text('h1'), await view.busy()], ['Фильтр помнит выбор', []], 'Пришёл новый ответ.');
      await view.go('/issues'); await view.answer(LIST); await view.go('/issues/ISS-003'); await view.fail(issue(3), 500, 'Сбой на сервере.'); same([view.text('h1'), await view.busy(), view.text('.outdated').includes('Сбой на сервере.')], ['Фильтр помнит выбор', ['.outdated'], true], 'Обновить не вышло: заявка остаётся, причина в .outdated.');
    }),
    'cache-editor': live(async open => {
      const view = await open('/issues/ISS-003'); await view.answer(issue(3)); view.colleague('PATCH', issue(3), { description: 'Коллега дополнил описание.' }); await view.click('.edit');
      same(await view.shown('.loading', 'form'), ['.loading'], 'Форма правки ждёт ответа сервера. Из памяти она взяла бы старые поля, и человек сохранил бы их поверх новых.');
      await view.answer(issue(3)); same(view.find('#description').value, 'Коллега дополнил описание.', 'В форме — то, что лежит на сервере сейчас.');
    }),
    'live-one': live(async (open, events) => {
      const view = await open('/issues'); same([events.sources.length, events.last().url], [1, EVENTS], 'Приложение открыло одно соединение.'); ok(!view.text('.live').includes('Обновляется само'), 'Сервер ещё не ответил: обещать обновления рано.'); await view.online(LIST);
      ok(view.text('.live').includes('Обновляется само'), 'Соединение открыто: в .live «Обновляется само».'); await view.go('/issues/ISS-003'); await view.answer(issue(3)); await view.go('/saved'); await view.go('/issues');
      same([events.sources.length, events.alive], [1, 1], 'Соединение одно на всё приложение: переходы его не закрывают и не открывают новых.');
      events.last().drop(); await view.settle(5); ok(view.text('.live').includes('Нет связи'), 'Связь пропала: в .live «Нет связи: данные могли устареть».'); await view.answer(LIST); await view.settle();
      events.last().accept(); await view.settle(); same([view.text('.live').includes('Обновляется само'), view.asks(LIST).length], [true, 1], 'Связь вернулась. Что было без неё, неизвестно: список перечитывают.');
    }),
    'live-update': live(async open => {
      const view = await open('/issues'); await view.answer(LIST); await view.answer('/api/summary'); await view.online(LIST); const before = view.ids();
      view.colleague('PATCH', issue(31), { title: 'Переименовал коллега', status: 'DONE' }); await view.tell('ISS-031'); same([view.asks(LIST).length, view.asks('/api/summary').length, await view.busy()], [1, 1, []], 'Событие: список и цифры перечитывают молча, без .loading, .updating и aria-busy.');
      const was = view.text('.totals'); await view.answer(LIST); await view.answer('/api/summary'); same([view.ids(), view.row('ISS-031').title, view.row('ISS-031').status, await view.busy()], [before, 'Переименовал коллега', 'Закрыта', []], 'Строка обновилась на своём месте. Состав прежний, .news не нужен.'); ok(view.text('.totals') !== was, 'Цифры над списком тоже обновились.');
      view.colleague('PATCH', issue(30), { title: 'Ещё раз' }); await view.settle(); await view.tell('ISS-030'); await view.fail(LIST, 500, 'Сбой на сервере.'); same([view.ids(), await view.busy()], [before, ['.outdated']], 'Фоновое чтение не удалось: строки на месте, но человек предупреждён.');
      await view.settle(); await view.tell('ISS-030'); await view.answer(LIST); same([view.row('ISS-030').title, await view.busy()], ['Ещё раз', []], 'Следующее событие исправило положение.');
    }),
    'live-news': live(async open => {
      const view = await open('/issues'); await view.answer(LIST); await view.answer('/api/summary'); await view.online(LIST); const before = view.ids(), found = view.text('.found');
      view.colleague('POST', LIST, { title: 'Новая от коллеги', description: '', priority: 'LOW' }); view.colleague('PATCH', issue(30), { title: 'Переименовал коллега' }); await view.tell('ISS-033', 'created'); await view.answer(LIST);
      same([view.ids(), view.text('.found'), view.row('ISS-030').title, await view.busy()], [before, found, 'Переименовал коллега', ['.news']], 'Появилась новая заявка: строки не сдвинулись, их содержимое обновилось, над списком .news.');
      ok(view.text('.news').includes('Список изменился'), 'В .news «Список изменился».'); same([view.row('ISS-023').moved, view.row('ISS-032').moved], [true, false], 'ISS-023 ушла на вторую страницу: в строке написано «Больше не на этой странице». Про остальные — нет.');
      const requests = view.http.requests.length; await view.click('.show-news'); same([view.ids(), await view.busy(), view.http.requests.length - requests], [['ISS-033', ...before.slice(0, 9)], [], 0], '.show-news показывает уже полученный ответ, запрос для этого не нужен.'); ok(!lost(), 'Кнопка исчезла вместе с фокусом.');
      const other = await open('/issues?status=OPEN'); await other.answer(LIST); await other.answer('/api/summary'); await other.online(LIST); other.colleague('PATCH', issue(31), { status: 'DONE' }); await other.tell('ISS-031'); await other.answer(LIST);
      same([other.row('ISS-031').moved, await other.busy()], [true, ['.news']], 'Коллега закрыл заявку, под отбор она больше не подходит: строка остаётся, но помечена.');
      await other.go('/issues?status=DONE'); same(await other.busy(), ['[aria-busy=true]'], 'Открыли другой отбор: .news говорила о прежнем и больше не нужна.'); await other.answer(LIST); same([other.ids().includes('ISS-031'), await other.busy()], [true, []], 'Другой отбор показывают целиком.');
      await other.settle(); await other.go('/issues?status=OPEN'); same([other.ids().includes('ISS-031'), await other.busy()], [false, ['.updating']], 'Запоминают последний ответ сервера, а не то, что было на экране.');
    }),
    'live-burst': live(async open => {
      const view = await open('/issues'); await view.answer(LIST); await view.answer('/api/summary'); await view.online(LIST); const from = view.asked().length, sent = () => view.asked().length - from;
      for (let count = 0; count < 20; count++) await view.tell('ISS-030'); same(sent(), 1, 'Двадцать событий подряд: первое читает список сразу, остальные ждут. Сейчас чтений');
      await view.settle(); same(sent(), 1, 'Полсекунды прошло, но ответа ещё нет: второе чтение не начинают. Сейчас чтений'); await view.answer(LIST); await view.settle(5); same(sent(), 2, 'События пришли после начала первого чтения: нужно ещё одно. Сейчас чтений');
      await view.answer(LIST); await view.settle(); same(sent(), 2, 'Больше поводов не было. Сейчас чтений');
      await view.tell('ISS-030'); await view.answer(LIST); await view.tell('ISS-030'); same(sent(), 3, 'Сервер ответил быстро, и сразу пришло следующее событие. Читать рано: полсекунды ещё не прошло. Сейчас чтений');
      await view.settle(); same(sent(), 4, 'Полсекунды прошло: событие не забыто, список читают ещё раз. Сейчас чтений'); await view.answer(LIST);
    }),
    'live-hidden': live(async (open, events) => {
      const view = await open('/issues'); await view.answer(LIST); await view.online(LIST); showTab(false); await view.settle(5); same(events.alive, 0, 'Вкладку спрятали: соединение закрыто, оно занимает одно из шести мест. Открытых соединений');
      showTab(true); await view.settle(); same([events.sources.length, events.alive], [2, 1], 'Вкладку показали: соединение открыто заново.'); events.last().accept(); await view.settle(); same(view.asks(LIST).length, 1, 'И список перечитали: пока вкладки не было видно, события не приходили.');
    }),
    'live-issue': live(async open => {
      const view = await open('/issues/ISS-003'); await view.answer(issue(3)); await view.answer('/api/summary'); await view.online(issue(3)); view.colleague('PATCH', issue(3), { status: 'DONE', description: 'Исправлено.' }); await view.tell('ISS-003');
      same(await view.busy(), [], 'Открытую заявку перечитывают молча.'); await view.answer(issue(3)); same([view.text('.meta .status'), view.text('.description')], ['Закрыта', 'Исправлено.'], 'Страница заявки обновилась сама.');
      view.colleague('DELETE', issue(3)); await view.settle(); await view.tell('ISS-003', 'removed'); await view.answer(issue(3)); ok(view.text('main').includes('ISS-003 не найдена'), 'Заявку удалили: страница говорит «Заявка ISS-003 не найдена».');
    }),
    'quick-status': live(async open => {
      const view = await open('/issues?status=OPEN'); await view.answer(LIST); await view.answer('/api/summary'); const before = view.ids(), fields = view.all('.quick-status');
      same([fields.length, fields.map(field => /ISS-\d+/.exec(field.getAttribute('aria-label'))?.[0]), view.row('ISS-031').chosen], [10, before, 'OPEN'], 'В каждой строке .quick-status с номером заявки в aria-label и нынешним статусом.');
      await view.choose('ISS-031', 'DONE'); const { status, chosen, mark } = view.row('ISS-031'); same([status, chosen, mark, view.ids(), view.writes()], ['Закрыта', 'DONE', 'Сохраняем…', before, [['PATCH', issue(31), { status: 'DONE' }]]], 'Новый статус виден сразу, запрос уже ушёл, строка на месте, в .save-state «Сохраняем…».');
      await view.reply(view.patches()[0]); same([view.row('ISS-031').status, view.row('ISS-031').mark, view.ids()], ['Закрыта', '', before], 'Сервер подтвердил: в .save-state пусто. Прежний статус не мелькает, пока список перечитывают.');
      await view.answer(LIST); same([view.ids(), view.row('ISS-031').status, view.row('ISS-031').moved, await view.busy()], [before, 'Закрыта', true, ['.news']], 'Закрытая заявка под отбор больше не подходит, но из-под руки строка не уезжает.');
      const all = await open('/issues'); await all.answer(LIST); await all.go('/issues/ISS-031'); await all.answer(issue(31)); await all.press('Закрыта'); await all.reply(all.patches()[0]); await all.go('/issues'); same([all.row('ISS-031').status, await all.busy()], ['Закрыта', ['.updating']], 'Статус изменили на странице заявки и вернулись: в запомненном списке уже новый статус.');
    }),
    'quick-order': live(async open => {
      const view = await open('/issues'); await view.answer(LIST); await view.answer('/api/summary'); const bodies = () => view.patches().map(({ path, body }) => [path.slice(-3), body.status]);
      await view.choose('ISS-031', 'DONE'); await view.choose('ISS-031', 'OPEN'); await view.choose('ISS-031', 'IN_PROGRESS'); await view.choose('ISS-029', 'IN_PROGRESS'); same(bodies(), [['031', 'DONE'], ['029', 'IN_PROGRESS']], 'По одной заявке не больше одного запроса сразу, другая заявка её не ждёт.');
      await view.reply(view.patches()[0]); same([bodies(), view.row('ISS-031').status, view.row('ISS-031').mark], [[['029', 'IN_PROGRESS'], ['031', 'IN_PROGRESS']], 'В работе', 'Сохраняем…'], 'Первый запрос закончился: уходит последнее из выбранного, а не каждое нажатие. На экране всё время выбор человека.');
      await view.reply(view.patches()[1]); await view.reply(view.patches()[0]); same([view.patches().length, view.row('ISS-031').status, view.row('ISS-029').status, view.http.model.issues.filter(({ id }) => ['ISS-029', 'ISS-031'].includes(id)).map(({ status }) => status)], [0, 'В работе', 'В работе', ['IN_PROGRESS', 'IN_PROGRESS']], 'Всё сохранено, экран и сервер говорят об одном.');
    }),
    'quick-background': live(async open => {
      const view = await open('/issues'); await view.answer(LIST); await view.answer('/api/summary'); await view.online(LIST); view.colleague('PATCH', issue(30), { title: 'Другая заявка' }); await view.choose('ISS-031', 'DONE'); await view.tell('ISS-030'); await view.answer(LIST);
      same([view.row('ISS-030').title, view.row('ISS-031').status], ['Другая заявка', 'Закрыта'], 'Пока запись в пути, пришёл ответ с прежним статусом. На экране остаётся выбор человека, остальное обновилось.');
      await view.settle(); await view.tell('ISS-030'); const [late] = view.asks(LIST), old = view.http.model.respond({ method: 'GET', path: LIST, query: { page: 0, size: 10 } }); await view.reply(view.patches()[0]); await view.reply(late, old);
      same(view.row('ISS-031').status, 'Закрыта', 'Чтение начали до записи, а закончили после: этот ответ уже устарел, показывать его нельзя.'); await view.answer(LIST); same([view.row('ISS-031').status, await view.busy()], ['Закрыта', []], 'Список перечитали после записи: всё сходится.');
    }),
    'quick-retry': live(async open => {
      const view = await open('/issues'), leaves = () => { const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return !event.defaultPrevented; }; await view.answer(LIST); same([leaves(), view.has('.unsaved')], [true, false], 'Всё сохранено: закрыть вкладку можно, .unsaved нет.');
      await view.choose('ISS-031', 'DONE'); same([leaves(), view.has('.unsaved')], [false, false], 'Запрос ещё идёт: перед закрытием вкладки браузер переспросит. Пугать человека в шапке рано.'); view.patches()[0].fail(503, 'Сервер перегружен.'); await view.settle(5);
      ok(view.row('ISS-031').mark.includes('повторим сами'), 'Сервер перегружен: в .save-state «Сервер не отвечает, повторим сами.».'); same([view.row('ISS-031').status, view.hrefs('.unsaved a'), leaves(), view.patches().length], ['Закрыта', ['/issues/ISS-031'], false, 0], 'Выбор остаётся на экране, в шапке .unsaved со ссылкой на заявку. Повторять сразу незачем.');
      await view.settle(1050); same(view.patches().length, 1, 'Через секунду запрос повторяют сами.'); view.patches()[0].offline(); await view.settle(5); ok(view.row('ISS-031').mark.includes('повторим сами'), 'Обрыв связи — тоже временный отказ.'); await view.settle(2050);
      await view.reply(view.patches()[0]); same([view.row('ISS-031').mark, view.has('.unsaved'), leaves()], ['', false, true], 'Третья попытка удалась: напоминаний больше нет.');
    }),
    'quick-failed': live(async open => {
      const view = await open('/issues'); await view.answer(LIST); await view.answer('/api/summary'); await view.choose('ISS-031', 'DONE'); view.patches()[0].fail(403, 'Недостаточно прав.'); await view.settle(5);
      ok(/не сохран/i.test(view.row('ISS-031').mark) && view.row('ISS-031').mark.includes('Недостаточно прав.'), `Отказ, который сам не пройдёт: в .save-state «Статус не сохранён.» и причина. Сейчас там «${view.row('ISS-031').mark}».`); same([view.patches().length, view.hrefs('.unsaved a')], [0, ['/issues/ISS-031']], 'Повторять самим бесполезно. В шапке .unsaved.');
      const again = view.line('ISS-031').querySelector('.save-again'); again.focus(); await view.click(again); await view.settle(5); same([view.writes().length, view.writes().at(-1), view.row('ISS-031').mark, lost()], [2, ['PATCH', issue(31), { status: 'DONE' }], 'Сохраняем…', false], '.save-again отправляет то же самое ещё раз. Кнопка исчезла, фокус — нет.');
      view.patches()[0].fail(403, 'Недостаточно прав.'); await view.settle(5); await view.go('/views'); same(view.hrefs('.unsaved a'), ['/issues/ISS-031'], 'Ушли на другую страницу: несохранённое не забыто.'); await view.click('.unsaved a'); await view.answer(issue(31));
      same([view.text('.meta .status'), view.mark().includes('Недостаточно прав.')], ['Закрыта', true], 'На странице заявки — тот же выбор и та же причина.'); const undo = view.find('.save-undo'); undo.focus(); await view.click(undo); await view.settle(5);
      same([view.text('.meta .status'), view.mark(), view.has('.unsaved'), lost(), view.writes().length], ['Открыта', '', false, false, 2], '.save-undo возвращает статус сервера и ничего не отправляет. Кнопка исчезла, фокус — нет.');
    }),
    'edit-changed': live(async open => {
      const view = await open('/issues/ISS-003/edit'); await view.answer(issue(3)); await view.answer('/api/summary'); await view.online(issue(3)); await view.typed({ description: 'Моё описание, над которым я работаю.' }); same(view.has('.changed'), false, 'Заявку никто не менял.');
      view.colleague('PATCH', issue(3), { status: 'DONE' }); await view.settle(); await view.tell('ISS-003'); await view.answer(issue(3)); same([view.has('.changed'), view.has('form')], [false, true], 'Изменился только статус: в форме его нет, и беспокоить человека незачем.');
      view.colleague('PATCH', issue(3), { title: 'Название от коллеги' }); await view.settle(); await view.tell('ISS-003'); same(await view.shown('.loading', 'form'), ['form'], 'Заявку перечитывают молча: форма на месте.'); await view.answer(issue(3));
      same([view.has('.changed'), view.find('#title').value === 'Название от коллеги', view.find('#description').value], [true, false, 'Моё описание, над которым я работаю.'], 'Коллега изменил название: появилась .changed, а поля формы никто не тронул.');
      await view.settle(); await view.tell('ISS-003'); await view.fail(issue(3), 500, 'Сбой на сервере.'); same([await view.shown('.failed', 'form', '.changed'), view.find('#description').value], [['form', '.changed'], 'Моё описание, над которым я работаю.'], 'Фоновое чтение не удалось: форма с набранным остаётся.');
      await view.submit(); same(view.writes(), [['PATCH', issue(3), { description: 'Моё описание, над которым я работаю.' }]], 'Не взяли новые значения и сохранили: уходит только своё, название коллеги не затёрто.');
    }),
    'edit-take': live(async open => {
      const view = await open('/issues/ISS-003/edit'); await view.answer(issue(3)); await view.answer('/api/summary'); await view.online(issue(3)); await view.typed({ description: 'Черновик, который не жалко.' }); view.colleague('PATCH', issue(3), { title: 'Название от коллеги', priority: 'LOW' }); await view.settle(); await view.tell('ISS-003'); await view.answer(issue(3));
      const take = view.find('.take'); take.focus(); await view.click(take); const fields = () => ['#title', '#description', '#priority'].map(field => view.find(field).value), saved = view.http.model.issues.find(({ id }) => id === 'ISS-003');
      same([fields(), view.has('.changed'), lost()], [[saved.title, saved.description, saved.priority], false, false], '.take кладёт в форму то, что лежит на сервере. .changed исчезла, фокус — нет.'); await view.typed({ description: 'Дописал своё.' }); await view.submit();
      same(view.writes(), [['PATCH', issue(3), { description: 'Дописал своё.' }]], 'Отличия считают уже от новых значений.');
      const other = await open('/issues/ISS-003/edit'); await other.answer(issue(3)); await other.online(issue(3)); other.colleague('PATCH', issue(3), { title: 'И снова коллега' }); await other.settle(); await other.tell('ISS-003'); await other.answer(issue(3)); await other.click('.take'); await other.go('/issues'); same([other.questions, other.url()], [[], '/issues'], 'После .take своих правок нет: уходить можно без вопроса.');
    }),
    'edit-own': live(async open => {
      const view = await open('/issues/ISS-003/edit'); await view.answer(issue(3)); await view.answer('/api/summary'); await view.online(issue(3)); await view.typed({ description: 'Сохраняю сам.' }); await view.submit(); const [patch] = view.patches();
      view.colleague('PATCH', issue(3), { description: 'Сохраняю сам.' }); await view.settle(); await view.tell('ISS-003'); if (view.asks(issue(3)).length) await view.reply(view.asks(issue(3))[0]); same(view.has('.changed'), false, 'Событие о своей же записи пришло раньше ответа на неё. Это не чужая правка.');
      await view.reply(patch); await view.settle(5); same([view.url(), view.has('.changed')], ['/issues/ISS-003', false], 'Сохранено: открылась страница заявки.');
    }),
    'live-axe': live(async open => {
      const clean = async (view, place) => same(await violations(view.element), [], `axe находит нарушения: ${place}.`);
      const list = await open('/issues'); await list.answer(LIST); await list.answer('/api/summary'); await list.online(LIST); list.colleague('POST', LIST, { title: 'Новая от коллеги', description: '', priority: 'LOW' }); await list.settle(); await list.tell('ISS-033', 'created'); await list.answer(LIST); await list.choose('ISS-031', 'DONE'); list.patches()[0].fail(403, 'Недостаточно прав.'); await list.settle(5); await clean(list, 'список с новостью и несохранённым статусом');
      await list.click('.unsaved a'); await list.answer(issue(31)); await clean(list, 'страница заявки с несохранённым статусом'); const editor = await open('/issues/ISS-003/edit'); await editor.answer(issue(3)); await editor.online(issue(3)); editor.colleague('PATCH', issue(3), { title: 'Название от коллеги' }); await editor.settle(); await editor.tell('ISS-003'); await editor.answer(issue(3)); await clean(editor, 'форма с чужой правкой');
    }),
    own: ownSpecs([app('live.spec.ts')], { minimum: 6, ...spec }),
    ...specSuite({
      application: 'w16-workshop-ex1', spec: app('live.spec.ts'), minimum: 6, ...spec,
      broken: {
        memory: ['вернулись к списку — прежние строки на экране сразу.', app('issue.service.ts'), 'return toLiveState(this.follow(() => this.pages.read(key)));', 'this.pages.forget(); return toLiveState(this.follow(() => this.pages.read(key)));'],
        place: ['по событию строки не двигаются, не появляются и не исчезают.', app('list-view.ts'), '(isSettled(view) ? refresh(view.page, step.value) : { page: step.value, news: null })', '{ page: step.value, news: null }'],
        content: ['содержимое строк обновляется, даже если состав списка изменился.', app('list-view.ts'), 'fresh.get(issue.id) ?? issue', 'fresh.size ? issue : issue'],
        choice: ['пока запись не подтверждена, на экране выбор человека.', app('issue-autosave.ts'), '{ ...issue, ...this.queue.patches().get(issue.id) }', 'this.queue.patches().size < 0 ? { ...issue } : issue'],
        order: ['по одной заявке не больше одного запроса сразу.', app('autosave.ts'), 'concatMap(id => this.send(id))', 'mergeMap(id => this.send(id))'],
        reconnect: ['после обрыва связи список перечитывают.', app('live.ts'), "kind !== 'lost'));", "kind === 'message'));"],
      },
    }),
  }, app('app.config.ts'), ['app.html', 'app.ts', 'issue.service.ts', 'issues-list.ts', 'issues-list.html', 'issue-detail.ts', 'issue-detail.html'].map(app), {
    startFrom: 'w15-workshop-ex1', creates: ['read-cache.ts', 'autosave.ts', 'issue-autosave.ts', 'event-stream.ts', 'reread.ts', 'live.ts', 'load-state.ts', 'list-view.ts', 'quick-status.ts', 'save-mark.ts', 'issue-editor.ts', 'issue-editor.html', 'live.spec.ts'].map(app), library: [app('issue-query.ts')], optional: [app('views/index.ts')], timeoutMs: 120000, parts: 4,
  }),
};
