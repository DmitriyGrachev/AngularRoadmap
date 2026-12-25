// Week 18: stage 10 of the learner's tracker. It moves to Spring: sign-in, versions, refusals by agreement, keys of creation, deletion.
import { violations } from './axe.mjs';
import { ok, quiet, same, tick } from './define.mjs';
import { component } from './render.mjs';
import { ownSpecs, specSuite } from './suites.mjs';
import { inWorld } from './tracker.mjs';
import { app, issue, live, lost } from './week-16-tracker.mjs';
import { stage9 } from './week-17-tracker.mjs';

const spec = { depth: 2 };
export const SPRING = { spring: true, secured: true, login: 'olga', typed: true };
const LIST = '/api/issues', SESSION = '/api/session', EVENTS = '/api/events', PATH = issue(32), PAGE = '/issues/ISS-032', EDIT = `${PAGE}/edit`, STEPS = `${PATH}/steps`;
const NOBODY = { status: 401, body: { type: 'urn:tracker:unauthorized', title: 'Unauthorized', status: 401, detail: 'Войдите, чтобы продолжить.' } };

export const waiting = (view, method, path) => view.http.waiting().filter(entry => entry.method === method && entry.path === path);
/** The request that has to be on its way now. */
export const sent = (view, method, path, why = '') => waiting(view, method, path).at(-1) ?? (() => { throw new Error(`${why}Нет запроса ${method} ${path}, который ждёт ответа. Сейчас ждут: ${view.http.waiting().map(entry => `${entry.method} ${entry.path}`).join(', ') || 'никакие'}.`); })();
export const all = (view, method, path) => view.http.requests.filter(entry => entry.method === method && entry.path === path);
export const reply = async (view, method, path, given) => { sent(view, method, path).answer(given); await view.settle(5); };
/** Answers all readings that are on their way, and the ones they cause. */
export const reads = async view => { for (let round = 0; round < 12; round++) { const next = view.http.waiting().find(({ method, path }) => method === 'GET' && path !== SESSION); if (!next) return; await view.reply(next); } };
const conflict = current => ({ status: 409, body: { type: 'urn:tracker:conflict', title: 'Conflict', status: 409, detail: 'Пока вы правили, это изменил кто-то другой.', current } });

export const box = view => [...view.element.querySelectorAll('dialog')].find(({ open }) => open) ?? null;
export const inBox = (view, selector) => { const open = box(view); if (!open) throw new Error('Окно входа не открыто: ни у одного dialog нет open.'); return open.querySelector(selector) ?? (() => { throw new Error(`В окне входа нет ${selector}.`); })(); };
/** The person answers the window. */
export const enter = async (view, password = 'olga123') => { await view.type(inBox(view, '[name=password]'), password); await view.click(inBox(view, '.enter')); await view.settle(5); await reply(view, 'POST', SESSION); };
/** The person fills in the page of sign-in. */
export const introduceAs = async (view, login, password = `${login}123`) => { await view.type('main [name=login]', login); await view.type('main [name=password]', password); await view.click('main button[type=submit]'); await view.settle(5); await reply(view, 'POST', SESSION); };
export const leave = async view => { await view.click('.leave'); await view.settle(5); };
const place = view => { const { pathname, searchParams } = new URL(view.url(), 'http://x'); return [pathname, searchParams.get('returnUrl')]; };
export const token = entry => entry.headers['x-xsrf-token'] ?? null, cookie = () => /XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1];

/** The page of editing with everything loaded and typed text in it. */
const MINE = 'Моё описание, над которым я работаю.';
async function editing(open, { typed = { description: MINE }, online = false } = {}) {
  const view = await open(EDIT); await view.answer(PATH); await view.answer('/api/summary'); if (online) await view.online(PATH); await view.typed(typed); return view;
}
const fields = view => ['#title', '#description', '#priority'].map(field => view.find(field).value);
const save = async view => { await view.submit(); await view.settle(5); };
const patches = view => all(view, 'PATCH', PATH).map(({ body }) => body);
const TITLE = 'Зависает страница со ста заявками', TEXT = 'Прокрутка дёргается на старых ноутбуках.';

const puts = view => all(view, 'PUT', STEPS).map(({ body }) => body);
const plan = async open => { const view = await open(`${PAGE}/steps`); await view.answer(STEPS); await view.answer('/api/summary'); return view; };
const rename = (view, index, title) => view.type(view.all('.step-title')[index], title);
const names = view => view.all('.step-title').map(({ value }) => value);

// Promises that stage 10 cancels or keeps in another way.
const { own, accepts, unknown, 'edit-changed': changed, 'edit-take': take, 'plan-gone': gone, ...earlier } = Object.fromEntries(Object.entries(stage9['w17-workshop-ex1'].checks).filter(([name]) => !name.startsWith('catches-')));

const fresh = {
  'session-guard': live(async (open, events) => {
    const view = await open('/issues?status=OPEN', { login: null }); same([place(view), document.title, view.http.log()], [['/login', '/issues?status=OPEN'], 'Вход', []], 'Никто не вошёл: открылась страница входа, адрес запомнен в returnUrl. Кроме GET /api/session, запросов нет: сервер ответил бы на них 401.');
    same([await view.shown('.leave', '.user', '.open-count', '.live', '.saved-link'), events.sources.length], [[], 0], 'В шапке нет ничего, что известно только вошедшему, и соединение /api/events не открыто.');
    for (const url of ['/issues/new', '/issues/ISS-003', '/issues/ISS-003/edit', '/issues/ISS-003/steps', '/saved', '/views', '/nowhere']) { await view.go(url); same(place(view), ['/login', url], `Адрес ${url} тоже закрыт.`); }
    same(all(view, 'GET', SESSION).length, 0, 'Кто вошёл, у сервера спросили один раз, а не при каждом переходе.'); await view.go('/issues?status=OPEN'); await introduceAs(view, 'olga');
    same([view.url(), all(view, 'POST', SESSION)[0].body, view.text('.user').includes('Ольга Климова')], ['/issues?status=OPEN', { login: 'olga', password: 'olga123' }, true], 'Вошли: открылся адрес, с которого отправили на вход, в шапке имя.'); same([events.sources.map(({ url }) => url), waiting(view, 'GET', '/api/summary').length], [[EVENTS], 1], 'Теперь есть и соединение с событиями, и счётчик.');
    const back = await open('/issues?status=DONE', { login: null }); await introduceAs(back, 'olga'); await back.back(); same(back.url(), '/issues?status=DONE', '«Назад» после входа не возвращает на страницу входа: её адрес заменяют.');
  }),
  'session-wrong': live(async open => {
    const view = await open('/issues', { login: null }); await introduceAs(view, 'olga', 'не помню'); same([view.texts('main .problem'), box(view), place(view)[0]], [['Неверный логин или пароль.'], null, '/login'], 'Пароль неверный: причина на странице. 401 на сам вход — обычный ответ, окно поверх страницы из-за него не нужно.');
    await view.click('main button[type=submit]'); await view.click('main button[type=submit]'); await view.settle(5); same(all(view, 'POST', SESSION).length, 2, 'Нажали дважды, а запрос один.'); await reply(view, 'POST', SESSION, { status: 503, body: '<html>Service Unavailable</html>' });
    same([view.texts('main .problem').join('').includes('не отвечает'), view.find('main [name=login]').value], [true, 'olga'], 'Сервер не ответил. Причина понятна, логин на месте.'); await introduceAs(view, 'olga'); same(place(view)[0], '/issues', 'С верным паролем вошли.');
  }),
  'session-resume': live(async open => {
    const view = await editing(open); view.http.expire(); await save(view); const first = sent(view, 'PATCH', PATH), old = cookie(); await view.reply(first); same([box(view) !== null, box(view)?.contains(document.activeElement), fields(view)[1]], [true, true, MINE], 'Вход закончился, когда человек нажал «Сохранить». Открылось окно, фокус внутри него, набранное на месте.');
    await enter(view, 'не тот'); same([box(view) !== null, inBox(view, '.problem').textContent.trim(), patches(view).length], [true, 'Неверный логин или пароль.', 1], 'Пароль неверный: окно остаётся, причина в его .problem.'); await enter(view);
    same([box(view), all(view, 'POST', SESSION).at(-1).body.login, patches(view)], [null, 'olga', [{ description: MINE, version: 0 }, { description: MINE, version: 0 }]], 'Вошли: окно закрылось, та же правка ушла ещё раз сама.'); const second = sent(view, 'PATCH', PATH); ok(cookie() !== old && token(second) === cookie(), 'После входа метка CSRF другая. Повтор должен уйти с новой, иначе сервер ответит 403.');
    await view.reply(second); same([view.url(), view.questions], [PAGE, []], 'Сохранено, как будто ничего не случилось.');
    localStorage.setItem('saved-issues', JSON.stringify(['ISS-031', 'ISS-032'])); const saved = await open('/saved', { clear: false }); saved.http.expire(); await saved.answer(issue(31)); await saved.answer(PATH); same(saved.element.querySelectorAll('dialog[open]').length, 1, 'Избранное загружает две заявки сразу, и вход закончился у обеих. Окно одно.'); await enter(saved); same([saved.asks(issue(31)).length, saved.asks(PATH).length], [1, 1], 'Вошли один раз, а повторились оба запроса.');
  }),
  'session-background': live(async (open, events) => {
    const view = await open('/issues'); await view.answer(LIST); await view.online(LIST); const row = view.all('.issue-row')[1]; row.focus(); view.http.expire(); await view.tell(); await view.answer('/api/summary'); await view.answer(LIST);
    same([box(view), document.activeElement === row, view.all('.issue-row').length], [null, true, 10], 'Счётчик и список перечитывала сама страница, и сервер ответил 401. Окно посреди чужой работы не открывают: фокус и строки на месте.'); same([view.text('.ended').includes('Вход закончился'), view.has('.live'), view.text('.user').includes('Ольга')], [true, false, true], 'В шапке — .ended вместо .live. Имя остаётся: войдёт тот же человек.');
    const before = events.sources.length, again = view.find('.enter-again'); again.focus(); await view.click(again); await view.settle(5); ok(box(view), '.enter-again открывает то же окно.'); await enter(view); same([view.has('.ended'), box(view), lost()], [false, null, false], 'Вошли: .ended исчезла вместе с кнопкой, но фокус не пропал.'); same(events.sources.length > before, true, 'Прежнее соединение с событиями открыли до нового входа. Нужно новое.');
    view.colleague('PATCH', issue(31), { title: 'Пока вас не было' }); events.last().accept(); await view.settle(); await view.answer(LIST); same(view.row('ISS-031').title, 'Пока вас не было', 'Соединение открылось: список перечитали, пропущенное видно.');
    const quick = await open('/issues'); await quick.answer(LIST); await quick.choose('ISS-031', 'DONE'); await quick.reply(quick.patches()[0]); quick.http.expire(); await quick.answer(LIST); same([box(quick), quick.has('.ended')], [null, true], 'После своей записи список тоже перечитывает сама страница.');
    const typing = await open('/issues/new'); typing.http.expire(); await typing.typed({ title: 'Человек ещё печатает' }); await tick(330); await typing.answer('/api/titles'); same([box(typing), typing.has('.ended'), typing.errors()], [null, true, ['', '']], 'Свободно ли название, форма спрашивает во время ввода. Окно посреди слова не открывают.');
  }),
  'session-refused': live(async (open, events) => {
    const view = await open('/issues'); await view.answer(LIST); await view.online(LIST); view.http.expire(); events.last().refuse(); await view.settle(5); await reply(view, 'GET', SESSION); same([view.has('.ended'), box(view), view.all('.issue-row').length], [true, null, 10], 'Сервер отказал в событиях, а причину EventSource не сообщает. Спросите GET /api/session: 401 означает, что вход закончился. Так бывает после перезапуска Java.');
    const before = events.sources.length; await view.settle(1100); same(events.sources.length, before, 'Пока человек не вошёл, стучаться за событиями незачем.');
    const other = await open('/issues'); await other.answer(LIST); await other.online(LIST); events.last().refuse(); await other.settle(5); await reply(other, 'GET', SESSION); same(other.has('.ended'), false, 'Сервер нас узнаёт: вход ни при чём.'); const count = events.sources.length; await other.settle(1100); same(events.sources.length, count + 1, 'Тогда соединение открывают ещё раз, как и раньше.');
    events.last().refuse(); await other.settle(5); for (const entry of waiting(other, 'GET', SESSION)) entry.answer({ status: 502, body: null }); await other.settle(5); same(other.has('.ended'), false, 'Сервер не отвечает: о входе это ничего не говорит.');
  }),
  'session-later': live(async open => {
    const view = await editing(open); view.http.expire(); await save(view); await view.reply(sent(view, 'PATCH', PATH)); await view.click(inBox(view, '.later')); await view.settle(5);
    same([box(view), view.texts('main .problem').join('').includes('Войдите, чтобы продолжить.'), fields(view)[1], view.has('.ended')], [null, true, MINE, true], '«Не сейчас»: окно закрылось, причина в .problem, набранное на месте, в шапке .ended.'); same([view.find('#description').matches(':disabled'), document.activeElement?.closest('main form') !== null && !lost()], [false, true], 'Поля снова доступны, фокус вернулся в форму.');
    await save(view); await view.reply(sent(view, 'PATCH', PATH)); ok(box(view), 'Новое нажатие — новый вопрос.'); const event = new Event('cancel', { cancelable: true }); if (box(view).dispatchEvent(event)) box(view).close(); await view.settle(5); same([box(view), view.texts('main .problem').length], [null, 1], 'Esc — тоже «Не сейчас».');
    await save(view); await view.reply(sent(view, 'PATCH', PATH)); await enter(view); await view.reply(sent(view, 'PATCH', PATH)); same(view.url(), PAGE, 'Передумал и вошёл: правка сохранена.');
  }),
  'session-leave': live(async (open, events) => {
    const view = await open(PAGE); await view.answer(PATH); await view.answer(STEPS); await view.answer('/api/summary'); await view.go('/issues'); await view.answer(LIST); await leave(view); const request = sent(view, 'DELETE', SESSION, 'Нажали .leave. ');
    same([place(view)[0], token(request) === cookie()], ['/login', true], '.leave открывает страницу входа и отправляет DELETE /api/session с меткой CSRF.'); await view.reply(request); same([await view.shown('.leave', '.user', '.live', '.unsaved'), events.alive], [[], 0], 'Вышли: в шапке ничего о человеке, соединение закрыто.');
    await introduceAs(view, 'ivan'); same([place(view)[0], view.text('.user').includes('Иван Серов'), view.all('.issue-row').length], ['/issues', true, 0], 'Вошёл Иван. Прочитанное Ольгой ему не показывают даже на мгновение.'); await view.answer(LIST); await view.go(PAGE); same(await view.shown('h1', '.loading'), ['.loading'], 'И заявку, которую открывала она, тоже.');
    const absent = await open('/issues'); await absent.answer(LIST); absent.http.expire(); await leave(absent); await absent.reply(sent(absent, 'DELETE', SESSION), NOBODY); same([absent.has('.user'), box(absent)], [false, null], 'Сессии уже не было: этого человек и хотел. Входить, чтобы выйти, не просят.');
  }),
  'session-unsaved': live(quiet(async open => {
    const view = await editing(open); view.leaving = false; await leave(view); same([view.questions.length, view.url(), all(view, 'DELETE', SESSION).length], [1, EDIT, 0], 'Выходят с несохранённой правкой: сначала вопрос. Человек остался — вход тоже остаётся.');
    const list = await open('/issues'); await list.answer(LIST); await list.choose('ISS-031', 'DONE'); list.patches()[0].fail(403, 'Недостаточно прав.'); await list.settle(5); list.leaving = false; await leave(list); same([list.questions.length, all(list, 'DELETE', SESSION).length], [1, 0], 'Статус не сохранился, и .unsaved об этом напоминает. После выхода сохранить его не сможет никто, поэтому снова вопрос.');
    list.leaving = true; await leave(list); await list.reply(sent(list, 'DELETE', SESSION)); await introduceAs(list, 'ivan'); await list.answer(LIST); same([list.has('.unsaved'), list.row('ISS-031').status, list.patches().length], [false, 'Открыта', 0], 'Вошёл Иван: выбор Ольги забыт. Отправить его от имени Ивана нельзя.');
    const stuck = await open('/issues'); await stuck.answer(LIST); await leave(stuck); await stuck.reply(sent(stuck, 'DELETE', SESSION), { status: 503, body: null }); same([stuck.has('.user'), stuck.text('.leave-problem').includes('не отвечает')], [true, true], 'Выйти не вышло. Промолчать нельзя: человек уйдёт от компьютера, а вход остался. Причина в .leave-problem.');
  })),
  'session-draft': live(async open => {
    const view = await open('/issues/new'); await view.typed({ title: 'Мысль Ольги', description: 'Недописана' }); await leave(view); await view.reply(sent(view, 'DELETE', SESSION)); await introduceAs(view, 'ivan'); await view.go('/issues/new'); same([fields(view).slice(0, 2), view.has('.draft')], [['', ''], false], 'Черновик Ольги Иван не видит.');
    await leave(view); await view.reply(sent(view, 'DELETE', SESSION)); await introduceAs(view, 'olga'); await view.go('/issues/new'); same([fields(view)[0], view.has('.draft')], ['Мысль Ольги', true], 'А Ольгу черновик дождался.');
  }),
  'version-status': live(async open => {
    const view = await open('/issues'); await view.answer(LIST); await view.answer('/api/summary'); await view.choose('ISS-031', 'DONE'); const version = view.http.model.issues.find(({ id }) => id === 'ISS-031').version; same(view.patches()[0]?.body, { status: 'DONE', version }, 'Статус уходит с версией, которую видел человек.'); await view.reply(view.patches()[0]); await view.choose('ISS-031', 'OPEN'); same(view.patches()[0]?.body, { status: 'OPEN', version: version + 1 }, 'Следующий — с версией из ответа.'); await view.reply(view.patches()[0]);
    view.colleague('PATCH', issue(30), { title: 'Название от коллеги' }); await view.choose('ISS-030', 'DONE'); const asked = view.asks(issue(30)).length; await view.reply(view.patches()[0]); same([view.patches()[0]?.body, asked], [{ status: 'DONE', version: 1 }, 0], 'Коллега успел изменить название, и сервер ответил 409. Статус это не затрагивает: повторите с версией из current, человека не спрашивайте. Перечитывать заявку перед записью незачем.');
    await view.reply(view.patches()[0]); await reads(view); same([view.row('ISS-030'), view.http.model.issues.find(({ id }) => id === 'ISS-030').title], [{ status: 'Закрыта', title: 'Название от коллеги', chosen: 'DONE', mark: '', moved: false }, 'Название от коллеги'], 'Записались обе правки.');
    await view.online(LIST); view.colleague('PATCH', issue(28), { title: 'Ещё одно название' }); await view.tell('ISS-028'); await view.answer(LIST); await view.choose('ISS-028', 'DONE'); same(view.patches()[0]?.body.version, 1, 'Список перечитали: теперь известна версия оттуда.'); await view.reply(view.patches()[0]); await reads(view);
    await view.choose('ISS-029', 'DONE'); const path = issue(29); let count = 0; for (; count < 6 && waiting(view, 'PATCH', path).length; count++) await view.reply(sent(view, 'PATCH', path), conflict({ ...view.http.model.issues.find(({ id }) => id === 'ISS-029'), version: count + 1 })); same([count, view.row('ISS-029').status, /не сохран/i.test(view.row('ISS-029').mark)], [3, 'Закрыта', true], 'Версию обгоняют раз за разом. После трёх запросов подряд остановитесь и скажите человеку.');
  }),
  'version-edit': live(async open => {
    const view = await editing(open); view.colleague('PATCH', PATH, { priority: 'LOW', status: 'IN_PROGRESS' }); await save(view); await view.reply(sent(view, 'PATCH', PATH)); same([patches(view), view.all('.dispute').length], [[{ description: MINE, version: 0 }, { description: MINE, version: 1 }], 0], 'Коллега изменил другие поля, и сервер ответил 409. Спорить не о чем: соедините правки и отправьте свою с новой версией.');
    await view.reply(sent(view, 'PATCH', PATH)); const { description, priority, status } = view.http.model.issues.find(({ id }) => id === 'ISS-032'); same([[description, priority, status], view.url(), view.questions], [[MINE, 'LOW', 'IN_PROGRESS'], PAGE, []], 'Сохранилось то, что сделали оба.');
    const twin = await editing(open); twin.colleague('PATCH', PATH, { description: MINE }); await save(twin); await twin.reply(sent(twin, 'PATCH', PATH)); same([patches(twin).length, twin.url(), twin.questions], [1, PAGE, []], 'Коллега записал ровно то же самое. Отправлять больше нечего: это успех.');
    const strange = await editing(open); await save(strange); await strange.reply(sent(strange, 'PATCH', PATH), conflict({ id: 'ISS-032', version: '1' })); same([patches(strange).length, strange.texts('main .problem').length, fields(strange)[1]], [1, 1, MINE], 'current пришёл извне. Если он незнакомого вида, соединять не с чем: скажите об отказе, набранное не трогайте.');
  }),
  'version-live': live(async open => {
    const view = await editing(open, { online: true }), field = view.find('#description'); field.focus(); view.colleague('PATCH', PATH, { priority: 'LOW', title: 'Название от коллеги' }); await view.settle(); await view.tell('ISS-032'); await view.answer(PATH);
    same([fields(view), document.activeElement === field], [['Название от коллеги', MINE, 'LOW'], true], 'Коллега изменил поля, которых человек не трогал: они обновились сами, набранное и фокус на месте.'); same(view.texts('.news'), ['Коллега изменил: название, приоритет. Форма уже обновлена.'], 'Молча менять форму нельзя.'); await save(view); same([patches(view), view.has('.news')], [[{ description: MINE, version: 1 }], false], 'Уходит только своё и сразу с новой версией. Сообщение о коллеге больше не нужно.');
    const calm = await editing(open, { typed: {}, online: true }); calm.colleague('PATCH', PATH, { title: 'Название от коллеги' }); await calm.settle(); await calm.tell('ISS-032'); await calm.answer(PATH); await calm.go('/issues'); same([calm.questions, calm.url()], [[], '/issues'], 'Сам человек ничего не менял: уходить можно без вопроса.');
    const late = await editing(open, { online: true }), old = late.http.peek(PATH); late.colleague('PATCH', PATH, { priority: 'LOW' }); await save(late); await late.reply(sent(late, 'PATCH', PATH), { status: 403, body: { type: 'urn:tracker:forbidden', status: 403, detail: 'Недостаточно прав.' } }); await late.settle(); await late.tell('ISS-032'); await late.answer(PATH); await late.settle(); await late.tell('ISS-032'); await late.reply(sent(late, 'GET', PATH), { status: 200, body: old }); same(fields(late)[2], 'LOW', 'Опоздавший ответ с меньшей версией ничего не меняет.');
  }),
  'version-dispute': live(async open => {
    const view = await editing(open); view.colleague('PATCH', PATH, { description: 'Описание от коллеги.' }); await save(view); await view.reply(sent(view, 'PATCH', PATH)); same([patches(view).length, view.all('.dispute').map(({ dataset }) => dataset.field), view.text('.dispute .theirs').includes('Описание от коллеги.'), fields(view)[1]], [1, ['description'], true, MINE], 'Описание изменили оба. Решает человек: .dispute[data-field=description] с текстом коллеги, а в поле остаётся своё.');
    ok(document.activeElement?.matches('.keep-mine'), 'Фокус — на первом решении.'); await save(view); same([patches(view).length, document.activeElement?.matches('.keep-mine')], [1, true], 'Пока спор не решён, форма не отправляется, а фокус снова на решении.'); await view.click('.keep-mine'); await view.settle(5); same([view.all('.dispute').length, lost()], [0, false], 'Решили: спора нет, фокус не пропал.');
    await save(view); same(patches(view)[1], { description: MINE, version: 1 }, 'Своё уходит с новой версией.'); await view.reply(sent(view, 'PATCH', PATH)); same(view.url(), PAGE, 'Сохранено.');
    const other = await editing(open, { typed: { description: MINE, title: 'Моё название' }, online: true }); other.colleague('PATCH', PATH, { description: 'Описание от коллеги.', title: 'Название от коллеги' }); await other.settle(); await other.tell('ISS-032'); await other.answer(PATH); same(other.all('.dispute').map(({ dataset }) => dataset.field), ['title', 'description'], 'О споре можно узнать и до отправки, из события.');
    await other.click('.dispute[data-field=description] .take-theirs'); await other.settle(5); same([fields(other).slice(0, 2), other.all('.dispute').length, document.activeElement?.matches('.keep-mine')], [['Моё название', 'Описание от коллеги.'], 1, true], '.take-theirs кладёт в поле текст коллеги, фокус — на следующем споре.'); await other.click('.keep-mine'); await tick(330); await other.answer('/api/titles'); await save(other); same(patches(other), [{ title: 'Моё название', version: 1 }], 'Уходит только то, что решили оставить своим.');
  }),
  'version-crowded': live(async open => {
    const view = await editing(open); await save(view); let count = 0; for (; count < 6 && waiting(view, 'PATCH', PATH).length; count++) { view.colleague('PATCH', PATH, { priority: ['LOW', 'MEDIUM', 'HIGH'][count % 3] }); await view.reply(sent(view, 'PATCH', PATH)); }
    same([count, view.texts('main .problem').length, fields(view)[1], view.find('#description').matches(':disabled'), lost()], [3, 1, MINE, false, false], 'Заявку меняют прямо сейчас, раз за разом. После трёх запросов подряд решает человек: причина в .problem, набранное и фокус на месте.'); await save(view); await view.reply(sent(view, 'PATCH', PATH)); same(view.url(), PAGE, 'Нажал ещё раз: сохранено.');
  }),
  'version-plan': live(async open => {
    const view = await plan(open); await rename(view, 0, 'Моё название'); view.colleague('PUT', STEPS, { items: view.http.peek(STEPS).items.slice(0, 3) }); await view.click('.save-plan'); await view.settle(5); same(puts(view).map(({ version }) => version), [0], 'План уходит с версией, которую видел человек.'); await reply(view, 'PUT', STEPS);
    same([view.texts('main .problem').join('').includes('изменил кто-то другой'), view.has('.changed'), names(view).length, names(view)[0], puts(view).length], [true, true, 4, 'Моё название', 1], 'План уже другой. Строки соединить нельзя: скажите об этом и предложите .take, набранное остаётся.');
    await view.click('.save-plan'); await view.settle(5); same([puts(view)[1]?.version, puts(view)[1]?.items.map(({ id, title }) => [id, title])], [1, [['s-1', 'Моё название'], ['s-2', 'Записать профиль прокрутки'], ['s-3', 'Рисовать только видимые строки'], [null, 'Проверить с клавиатуры']]], 'Человек решил оставить свой план. Он уходит с новой версией, а удалённый коллегой шаг — как новый: прежнего номера на сервере нет.'); await reply(view, 'PUT', STEPS); same([view.text('.plan-state'), view.has('.changed')], ['Всё сохранено.', false], 'Сохранено.');
    const other = await plan(open); await rename(other, 0, 'Моё название'); other.colleague('PUT', STEPS, { items: other.http.peek(STEPS).items.slice(1) }); await other.click('.save-plan'); await other.settle(5); await reply(other, 'PUT', STEPS); await other.click('.take'); await other.settle(5); same([names(other)[0], names(other).length, other.has('.changed'), other.texts('main .problem').length, other.text('.plan-state')], ['Записать профиль прокрутки', 3, false, 0, 'Всё сохранено.'], '.take берёт план из отказа, перечитывать его не нужно.');
  }),
  'version-first': live(async open => {
    const path = `${issue(1)}/steps`, view = await open('/issues/ISS-001/steps'); await view.answer(path); await view.click('.add-step'); await view.settle(5); await rename(view, 0, 'Первый шаг'); await view.click('.save-plan'); await view.settle(5); same(all(view, 'PUT', path)[0]?.body, { version: null, items: [{ id: null, title: 'Первый шаг', minutes: null, done: false }] }, 'У заявки ещё не было плана: version: null, а не 0 и не undefined.');
    await reply(view, 'PUT', path); await reads(view); await rename(view, 0, 'Первый шаг, уточнённый'); await view.click('.save-plan'); await view.settle(5); same(all(view, 'PUT', path)[1]?.body.version, 0, 'Второе сохранение — уже с версией из ответа.');
  }),
  'version-mark': live(async open => {
    const view = await open(PAGE); await view.answer(PATH); await view.answer(STEPS); await view.answer('/api/summary'); view.find('.steps .step-check'); await view.click(view.all('.steps .step-check')[2]); await view.settle(5); await reads(view); same(puts(view).map(({ version }) => version), [0], 'Отметка уходит с версией плана, который только что прочитали.');
    const { items } = view.http.peek(STEPS); view.colleague('PUT', STEPS, { items: [...items, { id: null, title: 'Шаг коллеги', minutes: 15, done: false }] }); await reply(view, 'PUT', STEPS); same([puts(view)[1]?.version, puts(view)[1]?.items.map(({ title, done }) => [title, done]).slice(2)], [1, [['Рисовать только видимые строки', true], ['Проверить с клавиатуры', false], ['Шаг коллеги', false]]], 'Между чтением и записью план изменил коллега. Отметка ставится на план из current: шаг коллеги на месте.');
    await reply(view, 'PUT', STEPS); await reads(view); same([view.http.peek(STEPS).items.length, view.text('.steps .save-state')], [5, ''], 'Записалось и то и другое.');
  }),
  format: live(quiet(async open => {
    const spring = { type: 'about:blank', title: 'Bad Request', status: 400, detail: 'Failed to convert java.lang.String to IssueStatus' }, view = await editing(open);
    for (const [name, given] of Object.entries({ 'Отказ Spring без нашего type': { status: 400, body: spring }, 'Отказ с чужим type': { status: 403, body: { type: 'https://proxy.local/denied', detail: 'ACL #12 denied' } }, 'Страница прокси': { status: 413, body: '<html><h1>Content Too Large</h1></html>' } })) {
      await save(view); await view.reply(sent(view, 'PATCH', PATH), given); const text = view.texts('main .problem').join(''); ok(text !== '' && !/java|convert|ACL|html|Large/i.test(text), `${name}: его слова не для человека. Нужен свой текст, а сейчас в .problem «${text}».`);
    }
    await save(view); await view.reply(sent(view, 'PATCH', PATH), { status: 403, body: { type: 'urn:tracker:csrf', status: 403, detail: 'Страница устарела. Обновите её.' } }); same(view.texts('main .problem'), ['Страница устарела. Обновите её.'], 'Наш type: detail написан для человека.');
    await save(view); await view.reply(sent(view, 'PATCH', PATH), { status: 400, body: { type: 'urn:tracker:invalid', status: 400, detail: 'Проверьте поля.', errors: [{ field: 'description', message: 'Первая причина.' }, { field: 'description', message: 'Вторая причина.' }, { field: 'quota', message: 'Лимит исчерпан.' }] } }); same([view.errors()[1], view.texts('main .problem').join('').includes('Лимит исчерпан.')], ['Первая причина. Вторая причина.', true], 'errors — список: у поля бывает две причины, а поля quota на форме нет.');
    const absent = await open('/issues/ISS-001'); await absent.answer(issue(1), { status: 404, body: { title: 'Not Found', status: 404 } }); same([await absent.shown('.failed'), absent.text('main').includes('не найдена')], [['.failed'], false], '404 без нашего type — не «такой заявки нет», а неверный адрес или чужой сервер.');
  })),
  'create-key': live(async open => {
    const view = await open('/issues/new'), posts = () => all(view, 'POST', LIST), key = index => posts()[index]?.headers['idempotency-key']; await view.typed({ title: 'Ответ потерян' }); await view.checked(); await save(view); ok(key(0), 'У запроса на создание нет заголовка Idempotency-Key.'); posts()[0].lose(); await view.settle(5);
    same([await view.shown('.unknown', 'main .problem', '.unknown a'), view.text('.unknown').includes('вторая не появится'), posts().length], [['.unknown'], true, 1], 'Ответ потерялся: создана ли заявка, неизвестно. Ссылка на поиск из этапа 4 больше не нужна: повтор стал безопасным, об этом и скажите.'); await tick(330); for (const entry of waiting(view, 'GET', '/api/titles')) entry.answer({ status: 200, body: { taken: false } });
    await save(view); same([posts().length, key(1)], [2, key(0)], 'Тот же черновик — тот же ключ.'); await view.reply(posts()[1]); same([view.url(), view.http.model.issues.filter(({ title }) => title === 'Ответ потерян').length], ['/issues/ISS-033', 1], 'Заявка одна.');
    await view.go('/issues/new'); await view.typed({ title: 'Другая заявка' }); await view.checked(); await save(view); posts()[2].offline(); await view.settle(5); await view.typed({ description: 'Дописали' }); await save(view); same([new Set([key(0), key(2), key(3)]).size, key(3) !== undefined], [3, true], 'Другой черновик — другой ключ: по прежнему сервер вернул бы прежнюю заявку.');
  }),
  'remove-ask': live(async open => {
    const ivan = await open(PAGE, { login: 'ivan' }); await ivan.answer(PATH); same([ivan.has('h1'), ivan.has('.remove')], [true, false], 'Удаляет только администратор. Ивану кнопку .remove не показывают.');
    const view = await open(`${PAGE}?status=OPEN`); await view.answer(PATH); view.leaving = false; await view.click('.remove'); await view.settle(5); same([view.questions.length, view.questions[0]?.includes('ISS-032'), all(view, 'DELETE', PATH).length], [1, true, 0], 'Удаление не отменить, поэтому сначала вопрос с номером заявки. Человек передумал: запроса нет.');
    view.leaving = true; const button = view.find('.remove'); button.focus(); await view.click(button); await view.click('.remove'); await view.settle(5); same([all(view, 'DELETE', PATH).length, document.activeElement === button, button.getAttribute('aria-disabled')], [1, true, 'true'], 'Нажали дважды, а запрос один. Кнопка — aria-disabled: выключенная потеряла бы фокус.');
  }),
  'remove-done': live(async open => {
    const view = await open('/issues?status=OPEN'); await view.answer(LIST); await view.answer('/api/summary'); await view.go(`${PAGE}?status=OPEN`); await view.answer(PATH); await view.click('.remove'); await view.settle(5); await reply(view, 'DELETE', PATH); same([view.url(), view.ids().includes('ISS-032'), view.all('.issue-row').length], ['/issues?status=OPEN', false, 9], 'Удалили: открылся список с тем же отбором. Заявки в нём нет, хотя новый ответ ещё в пути.');
    same([waiting(view, 'GET', LIST).length, waiting(view, 'GET', '/api/summary').length], [1, 1], 'Список и сводку спрашивают заново.'); await reads(view); await view.back(); same(view.url().startsWith(PAGE), false, '«Назад» не возвращает на страницу удалённой заявки.');
    const absent = await open(PAGE); await absent.answer(PATH); absent.colleague('DELETE', PATH); await absent.click('.remove'); await absent.settle(5); await reply(absent, 'DELETE', PATH); same([place(absent)[0], absent.has('.failed')], ['/issues', false], 'Коллега удалил её раньше, сервер ответил 404. Этого человек и хотел.');
  }),
  'remove-refused': live(async open => {
    const view = await open(PAGE); await view.answer(PATH); const press = async given => { await view.click('.remove'); await view.settle(5); await reply(view, 'DELETE', PATH, given); return view.texts('main .problem, main .unknown').join(' '); };
    ok((await press({ status: 403, body: { type: 'urn:tracker:forbidden', status: 403, detail: 'Недостаточно прав.' } })).includes('Недостаточно прав.'), 'Права отобрали, пока страница была открыта. Скрытая кнопка — удобство, решает сервер: покажите его причину.'); same([view.url(), view.find('.remove').getAttribute('aria-disabled')], [PAGE, 'false'], 'Мы на той же странице, кнопка снова работает.');
    const unclear = await press({ status: 504, body: '<html>Gateway Timeout</html>' }); ok(/не удалось узнать|неизвестно/i.test(unclear), `504: удалена ли заявка, неизвестно. Сейчас сказано «${unclear}».`);
    await view.click('.remove'); await view.settle(5); const request = sent(view, 'DELETE', PATH); await view.go('/saved'); await view.reply(request); same(view.url(), '/saved', 'Человек ушёл, не дождавшись ответа. Переносить его в список нельзя.');
  }),
  'spring-axe': live(async open => {
    const clean = async (view, where) => same(await violations(view.element), [], `axe находит нарушения: ${where}.`), out = await open('/issues', { login: null }); await introduceAs(out, 'olga', 'нет'); await clean(out, 'страница входа с отказом');
    const view = await editing(open, { typed: { description: MINE, title: 'Моё название' } }); view.http.expire(); await tick(330); await view.answer('/api/titles'); await save(view); await view.reply(sent(view, 'PATCH', PATH)); await clean(view, 'окно входа'); view.colleague('PATCH', PATH, { title: 'Название от коллеги', description: 'Описание от коллеги.', priority: 'LOW' }); await enter(view); await view.reply(sent(view, 'PATCH', PATH)); same(view.all('.dispute').length, 2, 'После входа сервер ответил 409: спор о двух полях.'); await clean(view, 'форма со спорами');
  }),
};

export const stage10 = {
  'w18-workshop-ex1': component({
    ...inWorld(SPRING, { ...fresh, ...earlier }),
    own: ownSpecs([app('spring.spec.ts')], { minimum: 6, ...spec }),
    ...specSuite({
      application: 'w18-workshop-ex1', spec: app('spring.spec.ts'), minimum: 6, ...spec,
      broken: {
        address: ['после входа открывается адрес, с которого отправили на вход.', app('login-page.ts'), "this.returnUrl() ?? '/'", "'/'"],
        token: ['после нового входа запрос повторяют с новой меткой CSRF.', app('resume.ts'), 'fresh ? request.clone(', 'fresh && !session.user() ? request.clone('],
        silent: ['фоновое чтение не открывает окно входа.', app('resume.ts'), 'if (request.context.get(BACKGROUND)) return throwError(() => error);', ''],
        version: ['правка уходит с версией заявки.', app('issue.service.ts'), '{ ...changes, version }', '{ ...changes, ...(version < 0 ? { version } : {}) }'],
        dispute: ['спорное поле без решения не отправляют.', app('issue-editor.ts'), 'if (form.disputed().length > 0) {', 'if (form.disputed().length > 9) {', app('issue-form.ts'), 'if (this.disputed().length > 0) { this.askToDecide(); return; }', ''],
        key: ['повтор создания уходит с тем же ключом.', app('creation-key.ts'), 'this.keys.get(text) ?? newKey()', 'newKey()'],
      },
    }),
  }, app('app.config.ts'), ['app.config.ts', 'app.routes.ts', 'app.html', 'app.ts', 'issue.service.ts', 'issue-detail.ts', 'issue-detail.html', 'models.ts'].map(app), {
    startFrom: 'w17-workshop-ex1',
    creates: [
      'problem.ts', 'explain.ts', 'failure.ts', 'field-errors.ts', 'conflict.ts', 'merge.ts', 'user.ts', 'session.ts', 'background.ts', 'sign-in-again.ts', 'sign-in-dialog.ts', 'resume.ts', 'login-page.ts', 'guards.ts', 'questions.ts', 'drafts.ts',
      'creation-key.ts', 'new-key.ts', 'event-stream.ts', 'live.ts', 'read-cache.ts', 'save-queue.ts', 'issue-autosave.ts', 'issue.schema.ts', 'issue-form.ts', 'issue-form.html', 'issue-editor.ts', 'issue-editor.html', 'steps-page.ts', 'steps-page.html', 'issue-steps.ts',
      'issue-editor.spec.ts', 'issues-list.spec.ts', 'live.spec.ts', 'saved-queue.spec.ts', 'saved.spec.ts', 'steps.spec.ts', 'totals.spec.ts', 'spring.spec.ts',
    ].map(app),
    library: [app('issue-query.ts')], optional: [app('views/index.ts')], timeoutMs: 120000, parts: 4,
  }),
};
