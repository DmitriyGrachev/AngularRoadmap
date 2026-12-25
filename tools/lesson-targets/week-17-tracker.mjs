// Week 17: stage 9 of the learner's tracker. An issue gets a plan: rows that are edited, saved as a whole and marked as done one by one.
import { violations } from './axe.mjs';
import { ok, quiet, same } from './define.mjs';
import { component } from './render.mjs';
import { ownSpecs, specSuite } from './suites.mjs';
import { app, issue, live, lost, stage8 } from './week-16-tracker.mjs';

const spec = { depth: 2 }, at = id => `${issue(id)}/steps`, STEPS = at(32), EDITOR = '/issues/ISS-032/steps';
const step = (id, title, minutes, done) => ({ id, title, minutes, done });
const PLAN = [step('s-1', 'Повторить на старом ноутбуке', 30, true), step('s-2', 'Записать профиль прокрутки', 60, true), step('s-3', 'Рисовать только видимые строки', 240, false), step('s-4', 'Проверить с клавиатуры', 45, false)];

const puts = view => view.http.waiting().filter(({ method }) => method === 'PUT');
/** Everything that has been sent to the server as a whole plan. */
const plans = view => view.writes().filter(([method]) => method === 'PUT').map(([, , { items }]) => items);
/** A colleague saves a plan. The page learns about it from an event or not at all. */
const theirs = (view, items, id = 32) => view.colleague('PUT', at(id), { items }).items;
/** Answers all readings of the steps, whoever has started them. */
async function reads(view, path = STEPS) { for (let round = 0; round < 12 && view.asks(path).length; round++) await view.reply(view.asks(path)[0]); }

/** The page of an issue with everything loaded. */
async function page(open, id = 32, query = '') {
  const view = await open(`/issues/ISS-${String(id).padStart(3, '0')}${query}`); await view.answer(issue(id)); await view.answer(at(id)); await view.answer('/api/summary'); return view;
}
/** The steps on that page: the text is free, the title and the time must be in it. */
const shown = (view, expected) => {
  const rows = view.all('.steps .step'), words = row => row.textContent.replace(/\s+/g, ' ').trim();
  return rows.map((row, index) => { const [title, time] = expected[index] ?? []; return [words(row).includes(title) ? title : words(row), words(row).includes(time) ? time : words(row), row.classList.contains('done')]; });
};

/** The editor of steps with everything loaded. */
async function editor(open, id = 32) { const view = await open(`/issues/ISS-${String(id).padStart(3, '0')}/steps`); await view.answer(at(id)); await view.answer('/api/summary'); view.find('.add-step'); return view; }
const PARTS = ['.step-title', '.step-minutes', '.step-done', '.up', '.down', '.remove', '.add-step', '.save-plan'];
const row = (view, place) => view.all('.step-row')[place - 1] ?? (() => { throw new Error(`Нет строки .step-row номер ${place}. Сейчас их ${view.all('.step-row').length}.`); })();
const inside = (view, place, selector) => row(view, place).querySelector(selector) ?? (() => { throw new Error(`В .step-row номер ${place} нет ${selector}.`); })();
const rows = view => view.all('.step-row').map((_, index) => [inside(view, index + 1, '.step-title').value, inside(view, index + 1, '.step-minutes').value, inside(view, index + 1, '.step-done').checked]);
const titles = view => rows(view).map(([title]) => title);
const state = view => view.text('.plan-state');
/** Where the focus is: '2 .up' or '.add-step'. */
const focus = view => {
  const element = document.activeElement, place = view.all('.step-row').findIndex(item => item.contains(element)) + 1, part = PARTS.find(selector => element?.matches(selector));
  return part ? `${place ? `${place} ` : ''}${part}` : element?.tagName ?? 'нигде';
};
const type = async (view, place, selector, value) => { const field = inside(view, place, selector); field.focus(); await view.type(field, value); };
const leave = async (view, place, selector) => { const field = inside(view, place, selector); field.blur(); field.dispatchEvent(new Event('focusout', { bubbles: true })); await view.settle(5); };
const press = async (view, place, selector) => { const button = inside(view, place, selector); button.focus(); await view.click(button); await view.settle(5); };
const add = async (view, title, minutes) => { const button = view.find('.add-step'); button.focus(); await view.click(button); await view.settle(5); const place = view.all('.step-row').length; if (title) await type(view, place, '.step-title', title); if (minutes) { await type(view, place, '.step-minutes', minutes); await leave(view, place, '.step-minutes'); } };
const save = async view => { const button = view.find('.save-plan'); button.focus(); await view.click(button); await view.settle(5); };
const refuse = async (view, status, message, fieldErrors) => { puts(view)[0].fail(status, message, fieldErrors); await view.settle(5); };
/** Fields marked as wrong: '2 .step-minutes'. */
const wrong = view => view.all('.step-row').flatMap((_, index) => ['.step-title', '.step-minutes'].filter(selector => inside(view, index + 1, selector).getAttribute('aria-invalid') === 'true').map(selector => `${index + 1} ${selector}`));
const described = field => (field.getAttribute('aria-describedby') ?? '').split(' ').map(id => id && document.getElementById(id)?.textContent.trim()).filter(Boolean).join(' ');

/** Marks on the page of the issue. */
const mark = async (view, place) => { const box = view.all('.steps .step-check')[place - 1]; if (!box) throw new Error(`У шага ${place} нет .step-check.`); box.focus(); await view.click(box); await view.settle(5); };
const saving = view => view.text('.steps .save-state');
const total = view => view.text('.steps-total');
const done = items => items.filter(({ done }) => done).map(({ id }) => id);

const { own, accepts, ...earlier } = Object.fromEntries(Object.entries(stage8['w16-workshop-ex1'].checks).filter(([name]) => !name.startsWith('catches-')));

export const stage9 = {
  'w17-workshop-ex1': component({
    ...earlier,
    'steps-page': live(async open => {
      const view = await open('/issues/ISS-032?status=OPEN'); await view.answer(issue(32)); same([view.text('h1') !== '', view.has('.steps')], [true, true], 'Заявка загрузилась: она на экране вместе с разделом .steps, даже если шаги ещё в пути.'); await view.answer(STEPS);
      const expected = [['Повторить на старом ноутбуке', '30 мин', true], ['Записать профиль прокрутки', '1 ч', true], ['Рисовать только видимые строки', '4 ч', false], ['Проверить с клавиатуры', '45 мин', false]]; same(shown(view, expected), expected, 'Шаги по порядку: название, время словами, у сделанных класс done.');
      same([total(view), view.hrefs('.edit-steps')], ['Сделано 2 из 4, осталось 4 ч 45 мин', ['/issues/ISS-032/steps?status=OPEN']], 'Итог и ссылка на редактор. Отбор списка едет вместе с ней.');
      const some = await page(open, 4); same(total(some), 'Сделано 1 из 3, осталось 20 мин, без оценки: 1', 'Шаг без оценки в сумму не попадёт, но промолчать о нём нельзя.'); const none = await page(open, 1); same([none.all('.steps .step').length, total(none)], [0, 'Шагов пока нет.'], 'У заявки нет шагов.');
      const all = await open('/issues/ISS-004'); theirs(all, [step(null, 'Готово', 10, true), step(null, 'Когда-нибудь', null, false)], 4); await all.answer(issue(4)); await all.answer(at(4)); same(total(all), 'Сделано 1 из 2, без оценки: 1', 'Время осталось неизвестно: «осталось 0 мин» было бы неправдой.');
      theirs(all, [step(null, 'Готово', 10, true)], 4); await all.go('/issues'); await all.go('/issues/ISS-004'); await all.answer(at(4)); same(total(all), 'Сделано 1 из 1', 'Всё сделано.');
      const lostIssue = await open('/issues/ISS-999'); await lostIssue.answer('/api/issues/ISS-999'); same(lostIssue.has('.steps'), false, 'Заявки нет — и шагов нет.');
    }),
    'steps-apart': live(quiet(async open => {
      const view = await open('/issues/ISS-032'); await view.answer(issue(32)); await view.fail(STEPS, 500, 'Сбой на сервере.'); same([view.has('.failed'), view.text('h1') !== '', view.text('.steps-failed').includes('Сбой на сервере.')], [false, true, true], 'Не загрузились шаги, а не заявка: она остаётся на экране, причина — в .steps-failed.');
      const button = view.find('.steps-retry'); button.focus(); await view.click(button); await view.settle(5); same([view.asks(STEPS).length, view.asks(issue(32)).length, lost()], [1, 0, false], '.steps-retry спрашивает только шаги. Кнопка исчезла, фокус — нет.'); await view.answer(STEPS); same([view.all('.steps .step').length, view.has('.steps-failed')], [4, false], 'Повтор помог.');
      const strange = await open('/issues/ISS-032'); await strange.answer(issue(32)); await strange.answer(STEPS, { status: 200, body: { items: [{ ...PLAN[0], minutes: '30' }] } }); same([strange.has('.steps-failed'), strange.all('.steps .step').length], [true, 0], 'Время пришло строкой. Ответы сервера проверяют схемой, как на этапе 6: иначе «30» + 45 даст 3045 минут.');
    })),
    'steps-live': live(async open => {
      const view = await page(open); await view.online(issue(32), STEPS); await view.go('/issues'); await view.go('/issues/ISS-032'); same([view.all('.steps .step').length, view.asks(STEPS).length], [4, 1], 'Вернулись к заявке: шаги помнятся вместе с ней, новый ответ уже запрошен.'); await view.answer(issue(32)); await view.answer(STEPS); await view.settle();
      theirs(view, [...PLAN.slice(0, 3), step(null, 'Шаг коллеги', 15, false)]); await view.tell('ISS-032'); same([view.has('.steps-loading'), view.all('.steps .step').length], [false, 4], 'Событие: шаги перечитывают молча.'); await view.answer(STEPS); same([shown(view, [[], [], [], ['Шаг коллеги', '15 мин']])[3], total(view)], [['Шаг коллеги', '15 мин', false], 'Сделано 2 из 4, осталось 4 ч 15 мин'], 'Шаг коллеги появился сам.');
      await view.settle(); await view.tell('ISS-032'); await view.fail(STEPS, 503, 'Сервер перегружен.'); same([view.all('.steps .step').length, view.has('.steps-failed')], [4, true], 'Фоновое чтение не удалось: прежние шаги остаются, рядом .steps-failed.');
    }),
    'plan-open': live(async open => {
      const view = await open(`${EDITOR}?status=OPEN`); same([await view.shown('.loading', '.step-row'), document.title], [['.loading'], 'Шаги заявки ISS-032'], 'Пока шаги загружаются.'); await view.answer(STEPS);
      same([rows(view), view.text('.plan-total'), state(view)], [[['Повторить на старом ноутбуке', '30 мин', true], ['Записать профиль прокрутки', '1 ч', true], ['Рисовать только видимые строки', '4 ч', false], ['Проверить с клавиатуры', '45 мин', false]], 'Сделано 2 из 4, осталось 4 ч 45 мин', 'Всё сохранено.'], 'План в форме.'); same(view.hrefs('.back'), ['/issues/ISS-032?status=OPEN'], '.back ведёт к заявке и не теряет отбор.');
      const broken = await open(EDITOR); await broken.fail(STEPS, 500, 'Сбой на сервере.'); same([await broken.shown('.failed', '.add-step'), broken.text('.failed').includes('Сбой на сервере.')], [['.failed'], true], 'Не загрузились: редактора нет. Пустая форма после «Сохранить» стёрла бы план.'); await broken.click('.failed .retry'); await broken.answer(STEPS); same(broken.all('.step-row').length, 4, '.retry.');
      const absent = await open('/issues/ISS-999/steps'); await absent.answer('/api/issues/ISS-999/steps'); same([absent.has('.add-step'), absent.text('main').includes('ISS-999 не найдена')], [false, true], 'Такой заявки нет.');
      const known = await page(open); theirs(known, [...PLAN, step(null, 'Шаг коллеги', 15, false)]); await known.click('.edit-steps'); same(await known.shown('.loading', '.step-row'), ['.loading'], 'Страница заявки помнит прежний план. Редактор в память не заглядывает: иначе сохранение стёрло бы шаг, о котором он не знал.'); await known.answer(STEPS); same(titles(known).at(-1), 'Шаг коллеги', 'В форме то, что лежит на сервере сейчас.');
    }),
    'plan-rows': live(async open => {
      const view = await editor(open), requests = view.http.requests.length; await add(view); same([rows(view).at(-1), focus(view)], [['', '', false], '5 .step-title'], 'Новый шаг встал в конец, фокус в его названии.'); await type(view, 5, '.step-title', 'Замерить снова'); await type(view, 5, '.step-minutes', '1:30'); same([view.text('.plan-total'), rows(view)[4][1]], ['Сделано 2 из 5, осталось 6 ч 15 мин', '1:30'], 'Итог меняется вместе с вводом, а сам ввод никто не трогает.');
      await leave(view, 5, '.step-minutes'); same(rows(view)[4], ['Замерить снова', '1 ч 30 мин', false], 'Вышли из поля: длительность приведена к одному виду.'); await press(view, 5, '.up'); same([titles(view).slice(3), focus(view), view.text('.moved')], [['Замерить снова', 'Проверить с клавиатуры'], '4 .up', 'Замерить снова: место 4 из 5'], 'Шаг поднялся, фокус остался на той же кнопке той же строки.');
      await type(view, 4, '.step-minutes', 'час'); await press(view, 4, '.up'); same([rows(view)[2].slice(0, 2), rows(view)[3].slice(0, 2)], [['Замерить снова', 'час'], ['Рисовать только видимые строки', '4 ч']], 'Набрали непонятное и переставили строку: текст едет вместе с ней. В значении его нет, он живёт только в поле, поэтому строка должна переехать вместе со своими элементами.'); await type(view, 3, '.step-minutes', '1:30');
      for (const place of [3, 2]) await press(view, place, '.up'); same([titles(view)[0], focus(view), inside(view, 1, '.up').disabled, inside(view, 5, '.down').disabled], ['Замерить снова', '1 .down', true, true], 'Наверху .up выключена: фокус переходит на соседнюю кнопку, а не пропадает.');
      await press(view, 2, '.remove'); same([titles(view).slice(0, 2), focus(view)], [['Замерить снова', 'Записать профиль прокрутки'], '2 .step-title'], 'Удалили второй: фокус в шаге, который встал на его место.'); await press(view, 4, '.remove'); same(focus(view), '3 .step-title', 'Удалили последний: фокус в новом последнем.'); for (let left = 3; left; left--) await press(view, 1, '.remove');
      same([view.all('.step-row').length, view.text('.plan-total'), focus(view), view.http.requests.length - requests], [0, 'Шагов пока нет.', '.add-step', 0], 'Удалили все. Ни одного запроса за всё это время.');
    }),
    'plan-rules': live(async open => {
      const view = await editor(open); await add(view); same(wrong(view), [], 'Человек ещё ничего не набрал: ругать рано.'); await leave(view, 5, '.step-title'); same([wrong(view), described(inside(view, 5, '.step-title')) !== ''], [['5 .step-title'], true], 'Вышел из пустого названия: у поля aria-invalid и текст ошибки, связанный через aria-describedby.');
      await save(view); same([plans(view), focus(view)], [[], '5 .step-title'], 'С ошибкой план не уходит, фокус — в первом неверном поле.'); await type(view, 5, '.step-title', 'x'.repeat(201)); same(wrong(view), ['5 .step-title'], 'Название длиннее 200 символов.'); await type(view, 5, '.step-title', 'Замерить снова'); same(wrong(view), [], 'Исправили.');
      for (const text of ['час', '0', '1:70']) { await type(view, 5, '.step-minutes', text); await leave(view, 5, '.step-minutes'); same([wrong(view), described(inside(view, 5, '.step-minutes')) !== ''], [['5 .step-minutes'], true], `Длительность «${text}».`); } await save(view); same(plans(view), [], 'И с непонятной длительностью план не уходит.');
      await type(view, 5, '.step-minutes', ''); await save(view); same([wrong(view), plans(view)[0]?.at(-1)], [[], step(null, 'Замерить снова', null, false)], 'Время можно не указывать.');
    }),
    'plan-save': live(async open => {
      const view = await editor(open); await add(view, ' Замерить снова ', '1:30'); await press(view, 5, '.up'); await type(view, 1, '.step-done', false); await save(view); same(view.writes(), [['PUT', STEPS, { items: [{ ...PLAN[0], done: false }, PLAN[1], PLAN[2], step(null, 'Замерить снова', 90, false), PLAN[3]] }]], 'Уходит весь план в порядке экрана. У нового шага id: null, в названии нет пробелов по краям.');
      const button = view.find('.save-plan'), field = inside(view, 2, '.step-title'); same([state(view), button.getAttribute('aria-disabled'), button.disabled, field.matches(':disabled')], ['Сохраняем…', 'true', false, false], 'Запрос идёт. Править можно, а .save-plan — aria-disabled, но не disabled: выключенная кнопка потеряла бы фокус.');
      await save(view); same(plans(view).length, 1, 'Второе нажатие во время запроса ничего не отправляет.'); await type(view, 2, '.step-title', 'Записать профиль ещё раз'); await view.reply(puts(view)[0]);
      same([view.url(), view.all('.step-row').length, field.isConnected && document.activeElement === field, field.value, state(view)], [EDITOR, 5, true, 'Записать профиль ещё раз', 'Есть несохранённые правки.'], 'Сохранено, страница открыта. То, что набрали за время запроса, на месте вместе с курсором, и оно ещё не сохранено.');
      await save(view); same(plans(view)[1].map(({ id }) => id), ['s-1', 's-2', 's-3', 's-8', 's-4'], 'Новый шаг получил номер из ответа. С id: null второе сохранение выбросило бы его и создало другой.'); await press(view, 4, '.up'); await view.reply(puts(view)[0]); await press(view, 3, '.down'); same(state(view), 'Всё сохранено.', 'Переставили и вернули на место: план тот же, что на сервере.');
    }),
    'plan-refuse': live(async open => {
      const view = await editor(open), first = () => puts(view)[0]; await type(view, 3, '.step-minutes', '9 ч'); await save(view); await press(view, 3, '.up'); await view.reply(first());
      same([wrong(view), titles(view)[1]], [['2 .step-minutes'], 'Рисовать только видимые строки'], 'Сервер отказал третьей строке отправленного плана. Теперь она вторая, и ошибка нужна у неё.'); same([described(inside(view, 2, '.step-minutes')).includes('рабочего дня'), view.has('.problem'), focus(view), state(view)], [true, true, '2 .step-minutes', 'Есть несохранённые правки.'], 'Текст сервера у поля, .problem под планом, фокус в отмеченном поле.');
      await save(view); same(plans(view).length, 2, 'Поле не трогали, но «Сохранить» снова спрашивает сервер.'); await refuse(view, 400, 'Проверьте поля.', { items: ['Не больше 30 шагов в одной заявке.'] }); same([wrong(view), view.text('.problem').includes('Не больше 30 шагов')], [[], true], 'У такого отказа нет строки: его место — в .problem.');
      await save(view); await press(view, 2, '.remove'); await view.reply(first()); same([wrong(view), view.text('.problem') !== ''], [[], true], 'Строку, которой отказали, уже удалили. Отметить нечего, но промолчать нельзя.');
      await save(view); await refuse(view, 500, 'Сбой на сервере.'); same([await view.shown('.unknown', '.problem'), titles(view).length], [['.unknown'], 3], '500: сохранён ли план, неизвестно. Строки на месте.'); await save(view); first().offline(); await view.settle(5); same(await view.shown('.unknown', '.problem'), ['.unknown'], 'Обрыв связи — тоже неизвестно.');
      await save(view); await refuse(view, 403, 'Недостаточно прав.'); same([await view.shown('.unknown', '.problem'), view.text('.problem').includes('Недостаточно прав.')], [['.problem'], true], 'Точный отказ.'); await save(view); await view.reply(first()); same([await view.shown('.unknown', '.problem'), state(view)], [[], 'Всё сохранено.'], 'Наконец сохранено.');
      const gone = await editor(open); theirs(gone, PLAN.slice(1)); await type(gone, 2, '.step-title', 'Моё название'); await save(gone); await gone.reply(puts(gone)[0]); same([gone.text('.problem').includes('уже удалил кто-то другой'), titles(gone).length], [true, 4], 'Отказ о номере шага: такого поля на экране нет, текст — в .problem.');
    }),
    'plan-leave': live(async open => {
      const away = async (view, expected, message) => { view.leaving = false; view.questions.length = 0; const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); await view.go('/issues'); same([view.questions.length, view.url(), event.defaultPrevented], expected ? [1, EDITOR, true] : [0, '/issues', false], message); };
      const view = await editor(open); await press(view, 4, '.remove'); await away(view, true, 'Удалили шаг и уходят: вопрос, а при закрытии вкладки — вопрос браузера. dirty об удалении не знает.'); await add(view, 'Проверить с клавиатуры', '45'); await press(view, 1, '.down'); await away(view, true, 'Переставили шаги.'); await save(view); await away(view, true, 'Запрос ещё идёт: пока сервер не подтвердил, это несохранённое.'); await view.reply(puts(view)[0]); await away(view, false, 'Сохранено: уходить можно молча.');
      const same4 = await editor(open, 4); same4.leaving = false; await type(same4, 3, '.step-minutes', 'полдня'); await same4.go('/issues'); same([same4.questions.length, same4.url()], [1, '/issues/ISS-004/steps'], 'Набрали «полдня». Значение поля было null и осталось null, но набранное жалко.'); await type(same4, 3, '.step-minutes', ''); await same4.go('/issues'); same(same4.questions.length, 1, 'Стёрли: план снова прежний, вопроса нет.');
    }),
    'plan-changed': live(async open => {
      const view = await editor(open); await view.online(STEPS); await type(view, 1, '.step-title', 'Моё название'); const saved = theirs(view, [...PLAN.slice(1), step(null, 'Шаг коллеги', 15, false)]); await view.tell('ISS-032'); await view.answer(STEPS);
      same([view.has('.changed'), titles(view)], [true, ['Моё название', ...PLAN.slice(1).map(({ title }) => title)]], 'Коллега изменил план: .changed есть, строки не тронуты.'); const take = view.find('.take'); take.focus(); await view.click(take); await view.settle(5);
      same([titles(view), view.has('.changed'), lost(), state(view)], [saved.map(({ title }) => title), false, false, 'Всё сохранено.'], '.take кладёт в форму план с сервера. Своих правок больше нет, фокус не пропал.');
      await view.settle(); await type(view, 1, '.step-title', 'Сохраняю сам'); await save(view); await view.reply(puts(view)[0]); same([view.has('.changed'), state(view)], [false, 'Всё сохранено.'], 'Своё сохранение подтверждено. Последнее, что прочитала страница, — план до него, но это не чужая правка.'); await reads(view); await view.settle();
      await type(view, 1, '.step-title', 'Сохраняю ещё раз'); await save(view); const [put] = puts(view); theirs(view, put.body.items); await view.tell('ISS-032'); await reads(view); same(view.has('.changed'), false, 'Событие о своей же записи пришло раньше ответа на неё. Это не чужая правка.'); await view.reply(put); same([view.has('.changed'), state(view)], [false, 'Всё сохранено.'], 'Ответ пришёл после события.'); await reads(view); await view.settle();
      const before = { status: 200, body: structuredClone({ items: view.http.model.lists.steps['ISS-032'] }) }; await view.tell('ISS-032'); const [late] = view.asks(STEPS); if (!late) throw new Error('Событие пришло, а план не перечитывают.'); await type(view, 1, '.step-title', 'И ещё раз сам'); await save(view); await view.reply(puts(view)[0]); if (view.asks(STEPS).includes(late)) await view.reply(late, before); same(view.has('.changed'), false, 'Чтение начали до сохранения, а ответ пришёл после, с прежним планом. Верить ему нельзя: такое чтение бросают.');
      await reads(view); await view.settle(); await view.tell('ISS-032'); if (view.asks(STEPS).length) await view.fail(STEPS, 500, 'Сбой на сервере.'); same([view.all('.step-row').length, view.has('.failed')], [4, false], 'Фоновое чтение не удалось: форма с набранным остаётся.');
    }),
    'plan-back': live(async open => {
      const view = await page(open); await view.click('.edit-steps'); await view.answer(STEPS); await press(view, 1, '.remove'); await save(view); await view.reply(puts(view)[0]); const reading = view.asks(STEPS).length; await view.click('.back'); await view.settle(5); same([view.url(), view.all('.steps .step').length], ['/issues/ISS-032', 3], `Вернулись к заявке: там уже новый план, прежний не мелькает${reading ? '' : ', даже пока его перечитывают'}.`);
    }),
    'plan-axe': live(async open => {
      const clean = async (view, place) => same(await violations(view.element), [], `axe находит нарушения: ${place}.`); await clean(await page(open), 'страница заявки с шагами'); const failed = await open('/issues/ISS-032'); await failed.answer(issue(32)); await failed.fail(STEPS, 500, 'Сбой на сервере.'); await clean(failed, 'шаги не загрузились');
      const view = await editor(open); await view.online(STEPS); await add(view); await type(view, 1, '.step-minutes', 'час'); await save(view); theirs(view, PLAN.slice(1)); await view.tell('ISS-032'); await view.answer(STEPS); await clean(view, 'редактор с ошибками и чужой правкой');
    }),
    'mark-now': live(async open => {
      const view = await page(open); same(view.all('.steps .step-check').map(({ checked }) => checked), [true, true, false, false], 'Рядом с каждым шагом .step-check.'); await mark(view, 3); same([total(view), saving(view)], ['Сделано 3 из 4, осталось 45 мин', 'Сохраняем…'], 'Отметка и итог меняются сразу, в .save-state раздела «Сохраняем…».'); await reads(view); const [put] = puts(view); if (!put) throw new Error('Отметили шаг, а запрос PUT не ушёл.');
      same(put.body, { items: PLAN.map((item, index) => index === 2 ? { ...item, done: true } : item) }, 'Сервер принимает план только целиком: уходят все шаги, отличается один.'); await view.reply(put); same([total(view), saving(view)], ['Сделано 3 из 4, осталось 45 мин', ''], 'Подтверждено: .save-state пуста, прежняя отметка не мелькает.'); await reads(view); same(total(view), 'Сделано 3 из 4, осталось 45 мин', 'И после чтения.');
      await mark(view, 1); await reads(view); same(done(puts(view)[0].body.items), ['s-2', 's-3'], 'Отметку можно и снять.');
    }),
    'mark-queue': live(async open => {
      const view = await page(open); await mark(view, 3); await reads(view); await mark(view, 4); await mark(view, 1); await reads(view); same([plans(view).length, total(view)], [1, 'Сделано 3 из 4, осталось 30 мин'], 'Отметили ещё два шага, пока первая запись идёт: на экране все три, а запрос PUT один. Два плана разом затёрли бы друг друга.');
      await view.reply(puts(view)[0]); await reads(view); same([plans(view).length, done(puts(view)[0]?.body.items ?? [])], [2, ['s-2', 's-3', 's-4']], 'Первая подтверждена: остальное уходит одним запросом.'); await view.reply(puts(view)[0]); await reads(view); same([plans(view).length, saving(view), total(view)], [2, '', 'Сделано 3 из 4, осталось 30 мин'], 'Больше записывать нечего.');
    }),
    'mark-colleague': live(async open => {
      const view = await page(open), [first, , third, fourth] = PLAN; theirs(view, [first, third, fourth, step(null, 'Шаг коллеги', 15, false)]); await mark(view, 3); await reads(view); same(puts(view)[0]?.body.items.map(({ title, done }) => [title, done]), [[first.title, true], [third.title, true], [fourth.title, false], ['Шаг коллеги', false]], 'Пока страница была открыта, коллега удалил второй шаг и добавил свой. В памяти этого ещё нет, поэтому план перед записью читают заново.');
      await view.reply(puts(view)[0]); await reads(view); theirs(view, [first, third]); await mark(view, 3); await reads(view); same(plans(view).slice(1).flat().some(({ title }) => title === fourth.title), false, 'Отметили шаг, которого на сервере уже нет: воскрешать его нельзя.'); for (const put of puts(view)) await view.reply(put); await reads(view); await view.settle(); same([saving(view), view.all('.steps .step').length], ['', 2], 'Отмечать нечего: очередь успокоилась, шаг исчез с экрана.');
    }),
    'mark-fail': live(async open => {
      const view = await page(open), before = total(view); await mark(view, 3); await reads(view); await refuse(view, 403, 'Недостаточно прав.'); same([total(view), saving(view).includes('Недостаточно прав.'), view.hrefs('.unsaved a')], ['Сделано 3 из 4, осталось 45 мин', true, ['/issues/ISS-032']], 'Отказ: отметка остаётся на экране, рядом причина, в .unsaved шапки — ссылка на заявку.');
      const press = async selector => { const button = view.find(`.steps ${selector}`); button.focus(); await view.click(button); await view.settle(5); }; await press('.save-again'); await reads(view); same([plans(view).length, saving(view), lost()], [2, 'Сохраняем…', false], '.save-again пробует ещё раз, фокус не пропал.'); await refuse(view, 403, 'Недостаточно прав.'); await press('.save-undo'); same([total(view), saving(view), view.has('.unsaved a'), lost()], [before, '', false, false], '.save-undo возвращает то, что на сервере.');
      await mark(view, 4); await reads(view); await refuse(view, 503, 'Сервер перегружен.'); same(saving(view), 'Сервер не отвечает, повторим сами.', '503 проходит сам.'); await view.go('/issues'); await view.settle(1100); await reads(view); const [again] = puts(view); if (!again) throw new Error('Через секунду запись не повторили. Человек уже ушёл со страницы, но отметка не должна пропасть.'); await view.reply(again); same(view.http.model.lists.steps['ISS-032'].map(({ done }) => done), [true, true, false, true], 'Сохранено, хотя страница уже другая.');
    }),
    'mark-axe': live(async open => {
      const view = await page(open); await mark(view, 3); await reads(view); await refuse(view, 403, 'Недостаточно прав.'); same(await violations(view.element), [], 'axe находит нарушения: заявка с несохранёнными отметками.');
    }),
    own: ownSpecs([app('steps.spec.ts')], { minimum: 6, ...spec }),
    ...specSuite({
      application: 'w17-workshop-ex1', spec: app('steps.spec.ts'), minimum: 6, ...spec,
      broken: {
        estimate: ['шаги без оценки названы отдельно.', app('steps.ts'), 'left.filter(({ minutes }) => minutes === null).length', '0'],
        number: ['новый шаг получает номер из ответа.', app('row-errors.ts'), "row.controls['id'].setValue(saved[index].id)", 'void [row, saved[index].id]'],
        place: ['отказ сервера стоит у своей строки, даже если её переставили.', app('row-errors.ts'), 'about = sent[Number(index)];', 'about = sent[Number(index)] && { ...sent[Number(index)], row: rows[Number(index)] };'],
        removed: ['удалённый шаг — несохранённая правка.', app('steps-form.ts'), '!samePlan(draftOf(form), steps)', 'form.dirty'],
        mine: ['своё сохранение — не чужая правка.', app('steps-page.ts'), 'this.confirmed.set(saved);', ''],
        others: ['отметка не стирает шаг, который добавил коллега.', app('issue.service.ts'), 'const marked = steps.map(', 'const marked = steps.filter(step => step.id in marks).map('],
      },
    }),
  }, app('app.config.ts'), ['app.html', 'app.ts', 'issue.service.ts', 'issues-list.ts', 'issues-list.html', 'issue-detail.ts', 'issue-detail.html', 'models.ts', 'app.routes.ts'].map(app), {
    startFrom: 'w16-workshop-ex1',
    creates: [
      'row-errors.ts', 'duration.ts', 'duration-input.ts', 'steps.ts', 'steps-form.ts', 'steps-editor.ts', 'steps-editor.html', 'steps-page.ts', 'steps-page.html', 'issue-steps.ts', 'issue-steps.html', 'step-marks.ts', 'save-queue.ts', 'editing.ts',
      'schema.ts', 'issue.schema.ts', 'texts.ts', 'guards.ts', 'save-mark.ts', 'issue-autosave.ts', 'issue-editor.ts', 'issue-editor.spec.ts', 'steps.spec.ts',
    ].map(app),
    library: [app('issue-query.ts')], optional: [app('views/index.ts')], timeoutMs: 120000, parts: 4,
  }),
};
