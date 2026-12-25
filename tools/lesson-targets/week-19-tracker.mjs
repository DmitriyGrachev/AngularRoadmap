// Week 19: stage 11, the last one. The learner designs comments alone, from the table to the browser, and gives the tracker what a release needs.
import { browserSuite } from '../browser/playwright.mjs';
import { violations } from './axe.mjs';
import { ok, quiet, same, target } from './define.mjs';
import { showTab } from './events.mjs';
import { component } from './render.mjs';
import { ownSpecs, specSuite } from './suites.mjs';
import { inWorld } from './tracker.mjs';
import { app, issue, live, lost } from './week-16-tracker.mjs';
import { all, box, cookie, enter, inBox, introduceAs, leave, reads, reply, sent, SPRING, stage10, token, waiting } from './week-18-tracker.mjs';

const spec = { depth: 2 }, LIST = '/api/issues', SESSION = '/api/session', PATH = issue(32), PAGE = '/issues/ISS-032', OTHER = '/issues/ISS-031', STEPS = `${PATH}/steps`, COMMENTS = `${PATH}/comments`, FIELD = '.comment-form [name=comment]';
const FORBIDDEN = { status: 403, body: { type: 'urn:tracker:forbidden', title: 'Forbidden', status: 403, detail: 'Недостаточно прав.' } }, PROXY = { status: 504, body: '<html><h1>504 Gateway Timeout</h1></html>' };
const CODE = '3f2a91bc', DOWN = { status: 500, body: { type: 'about:blank', title: 'Internal Server Error', status: 500 }, headers: { 'X-Request-Id': CODE } };

/** The card of an issue with everything loaded. `said` — what people have written before: [login, text]. */
async function card(open, { said = [], login = 'olga', online = false, ...options } = {}) {
  const view = await open(PAGE, { login, ...options }); await view.answer(PATH);
  for (const [who, text] of said) view.colleague('POST', COMMENTS, { text }, who);
  await view.answer(COMMENTS); await reads(view); if (online) await view.online(PATH, STEPS, COMMENTS); return view;
}
const words = element => element?.textContent.replace(/\s+/g, ' ').trim() ?? '';
const texts = view => view.all('.comments .comment-text').map(({ textContent }) => textContent.trim());
const button = (view, text) => view.all('.comments .comment').find(item => item.textContent.includes(text))?.querySelector('.remove-comment') ?? null;
/** What a screen reader would call it. */
const nameOf = element => element.getAttribute('aria-label') ?? (element.getAttribute('aria-labelledby') ?? '').split(' ').map(id => words(document.getElementById(id))).join(' ').trim() ?? '';
const field = view => view.find(FIELD), write = (view, text) => view.type(field(view), text);
const send = async view => { await view.click('.comment-form button[type=submit], .comment-form button:not([type])'); await view.settle(5); };
const keys = async (view, more) => { field(view).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true, ...more })); await view.settle(5); };
const posts = view => all(view, 'POST', COMMENTS), keyOf = entry => entry?.headers['idempotency-key'] ?? null;
const answered = async (view, given) => { await reply(view, 'POST', COMMENTS, given); await reads(view); };
const troubles = view => view.texts('.comment-form .problem, .comment-form .unknown').join(' ');
/** Both may be in the page all the time or only when there is something to say. */
const wrong = view => view.texts('.comment-form .field-error').join(' ').trim(), left = view => view.texts('.comment-form .comment-left').join(' ').trim();
/** The comments of the server, whoever asks. */
const kept = view => view.http.peek(COMMENTS).items.map(({ text }) => text);
const press = async (view, target) => { target.focus(); await view.click(target); await view.settle(5); };
const drafts = () => Object.values(localStorage).filter(value => value.includes('Недописанн')).length;

/** The page belongs to one release, the server may already have another. */
const withRelease = check => live(async (open, events) => {
  const script = Object.assign(document.createElement('script'), { type: 'text/plain' }); script.setAttribute('src', 'main-AAAAAAAA.js'); document.head.append(script);
  const { fetch } = globalThis, server = { release: 'AAAAAAAA' };
  globalThis.fetch = async () => new Response(`<!doctype html><script src="main-${server.release}.js" type="module"></script>`, { headers: { 'content-type': 'text/html' } });
  try { return await check(open, server, events); } finally { globalThis.fetch = fetch; script.remove(); }
});

const comments = {
  'comments-read': live(async open => {
    const view = await open(PAGE); await view.answer(PATH); same([view.has('h1'), await view.shown('.comments-loading', '.comment', '.comments-empty', '.comments-failed'), view.asks(COMMENTS).length], [true, ['.comments-loading'], 1], 'Заявка уже на экране, а комментарии в пути: у них свой запрос и свой .comments-loading.');
    view.colleague('POST', COMMENTS, { text: 'Вижу то же.\nВторой день.' }, 'ivan'); view.colleague('POST', COMMENTS, { text: 'Проверю <b>вечером</b> & завтра.' }, 'olga'); await view.answer(COMMENTS);
    same([view.texts('.comments .comment-author'), texts(view)], [['Иван Серов', 'Ольга Климова'], ['Вижу то же.\nВторой день.', 'Проверю <b>вечером</b> & завтра.']], 'Старые первыми, у каждого автор. Перевод строки на месте, разметка в тексте — обычные знаки.');
    const times = view.all('.comments .comment time'); same(times.map(time => time.getAttribute('datetime')), view.http.peek(COMMENTS).items.map(({ createdAt }) => createdAt), 'Время — элемент time с datetime из ответа.'); ok(times.every(time => /\d{1,2} [а-я]+/.test(words(time)) && /\d\d:\d\d/.test(words(time))), `В тексте time — день, месяц словом и часы с минутами. Сейчас: ${times.map(words).join('; ')}.`);
    await reads(view); await view.go('/issues'); await view.answer(LIST); await view.go(PAGE); same([texts(view).length, view.has('.comments-loading')], [2, false], 'Вернулись к заявке. Она на экране сразу, и комментарии, которые уже читали, — тоже.');
    const empty = await open('/issues/ISS-001'); await empty.answer(issue(1)); await empty.answer(`${issue(1)}/comments`); same(await empty.shown('.comments-empty', '.comment', '.comments-loading', '.comments-failed'), ['.comments-empty'], 'Комментариев нет: об этом говорит .comments-empty.');
  }),
  'comments-failed': live(async open => {
    const view = await open(PAGE); await view.answer(PATH); await view.fail(COMMENTS, 503, 'Сервер перегружен.'); same([view.has('h1'), await view.shown('.comments-failed', '.comments-loading', '.comments-empty'), view.text('.comments-failed').includes('Сервер перегружен.')], [true, ['.comments-failed'], true], 'Комментарии не пришли: причина в .comments-failed, заявка на месте. «Пока никто не написал» здесь было бы неправдой.');
    await write(view, 'Напишу и без списка'); await send(view); same(posts(view).length, 1, 'Список не загрузился, но написать можно.'); await reply(view, 'POST', COMMENTS); same(field(view).value, '', 'Комментарий записан, поле пустое.'); await reads(view);
    const again = await open(PAGE); await again.answer(PATH); await again.fail(COMMENTS, 503, 'Сервер перегружен.'); await press(again, again.find('.comments-retry')); same([again.asks(COMMENTS).length, lost()], [1, false], '.comments-retry спрашивает ещё раз. Кнопка исчезла, фокус — нет.'); await again.answer(COMMENTS); same(await again.shown('.comments-failed', '.comments-empty'), ['.comments-empty'], 'Ответ пришёл: сообщения о сбое нет.');
  }),
  'comments-add': live(async open => {
    const view = await card(open, { said: [['ivan', 'Вижу то же.']] }); field(view).focus(); await write(view, '  Проверю вечером.  '); await send(view); const request = sent(view, 'POST', COMMENTS);
    same([request.body, keyOf(request) !== null, token(request) === cookie()], [{ text: 'Проверю вечером.' }, true, true], 'Уходит POST с текстом без пробелов по краям, с Idempotency-Key и с меткой CSRF.'); same([field(view).value.trim(), field(view).readOnly, field(view).disabled, texts(view).length], ['Проверю вечером.', true, false, 1], 'Пока сервер не ответил, текст на месте, а поле — readonly. disabled отнял бы у него фокус.');
    await send(view); await keys(view, { ctrlKey: true }); same(posts(view).length, 1, 'Нажали ещё дважды, а запрос один.'); await reply(view, 'POST', COMMENTS); same([texts(view), field(view).value, field(view).readOnly, lost()], [['Вижу то же.', 'Проверю вечером.'], '', false, false], 'Записано: комментарий внизу списка сразу, хотя список ещё перечитывают. Поле пустое и снова доступно, фокус не пропал.');
    await reads(view); same(texts(view), ['Вижу то же.', 'Проверю вечером.'], 'Список перечитали: комментарий по-прежнему один.');
  }),
  'comments-keyboard': live(async open => {
    const view = await card(open); field(view).focus(); await write(view, 'С клавиатуры'); await keys(view); await keys(view, { shiftKey: true }); same(posts(view).length, 0, 'Enter — новая строка, а не отправка.'); await keys(view, { ctrlKey: true }); same(posts(view).length, 1, 'Ctrl+Enter отправляет.'); await answered(view); same([texts(view), document.activeElement === field(view)], [['С клавиатуры'], true], 'Фокус остался в поле: можно писать следующий.');
  }),
  'comments-limits': live(async open => {
    const view = await card(open); same([wrong(view), left(view)], ['', ''], 'Человек ещё ничего не сделал: ругаться и считать рано.');
    for (const text of ['', '  \n ']) { await write(view, text); await send(view); same([posts(view).length, wrong(view) !== '', field(view).getAttribute('aria-invalid'), document.activeElement === field(view)], [0, true, 'true', true], `Текст ${JSON.stringify(text)}: запроса нет, причина в .field-error, у поля aria-invalid и фокус.`); }
    await write(view, 'я'.repeat(950)); same([wrong(view), left(view).includes('50')], ['', true], 'Человек исправился: ошибки нет. До предела осталось 50 знаков, об этом говорит .comment-left.');
    await write(view, 'я'.repeat(1003)); same([field(view).value.length, field(view).hasAttribute('maxlength'), left(view).includes('3')], [1003, false, true], 'Вставили длинный текст. Обрезать его молча нельзя, а maxlength так и делает. .comment-left говорит, сколько знаков лишних.'); await send(view); same([posts(view).length, wrong(view) !== '', field(view).value.length], [0, true, 1003], 'Длиннее 1000 знаков не отправляем.');
    await write(view, ` ${'я'.repeat(1000)} `); await send(view); same(posts(view).length, 1, 'Ровно 1000 знаков без пробелов по краям сервер примет.');
  }),
  'comments-refused': live(async open => {
    const view = await card(open); await write(view, 'Спорный текст'); await send(view); await answered(view, FORBIDDEN); same([troubles(view), field(view).value, field(view).readOnly, texts(view).length], ['Недостаточно прав.', 'Спорный текст', false, 0], 'Сервер отказал: причина в .problem, текст на месте, поле доступно.');
    await write(view, 'Другой текст'); same(troubles(view), '', 'Текст изменили: прежний отказ был не о нём.'); await send(view); await answered(view, { status: 400, body: { type: 'urn:tracker:invalid', status: 400, detail: 'Проверьте поля.', errors: [{ field: 'text', message: 'Не больше 500 символов.' }] } });
    ok(`${troubles(view)} ${wrong(view)}`.includes('Не больше 500 символов.'), 'Правило на сервере изменилось раньше, чем на странице. Причину сервер называет в errors, «Проверьте поля.» человеку не поможет.');
  }),
  'comments-unknown': live(async open => {
    const view = await card(open); await write(view, 'Ответ потерян'); await send(view); posts(view)[0].lose(); await view.settle(5); same([await view.shown('.comment-form .unknown', '.comment-form .problem'), field(view).value, field(view).readOnly, posts(view).length], [['.comment-form .unknown'], 'Ответ потерян', false, 1], 'Ответ потерялся: записан ли комментарий, неизвестно. Об этом говорит .unknown, текст на месте, сама страница запрос не повторяет.');
    await send(view); same(keyOf(posts(view)[1]), keyOf(posts(view)[0]), 'Тот же текст — тот же ключ.'); posts(view)[1].lose(504); await view.settle(5); await write(view, 'Другой текст'); await send(view); ok(keyOf(posts(view)[2]) !== keyOf(posts(view)[0]), 'Другой текст — другой ключ: по прежнему сервер вернул бы прежний комментарий.'); posts(view)[2].offline(); await view.settle(5);
    await write(view, 'Ответ потерян'); await send(view); same(keyOf(posts(view)[3]), keyOf(posts(view)[0]), 'Вернулись к первому тексту, и ключ снова первый: тот запрос мог выполниться.'); await answered(view); same([kept(view), texts(view), field(view).value], [['Ответ потерян'], ['Ответ потерян'], ''], 'Записан один раз.');
    await write(view, 'Ответ потерян'); await send(view); ok(keyOf(posts(view)[4]) !== keyOf(posts(view)[0]), 'Комментарий записан и закрыт. Тот же текст ещё раз — это уже новый комментарий, и ключ у него новый.');
  }),
  'comments-reload': live(async open => {
    const view = await card(open); await write(view, 'Страницу закрыли'); await send(view); const [first] = posts(view); const again = await card(open, { clear: false }); same([field(again).value, field(again).readOnly], ['Страницу закрыли', false], 'Страницу закрыли раньше, чем пришёл ответ. Текст на месте.');
    await send(again); same(keyOf(posts(again)[0]), keyOf(first), 'Первый запрос мог дойти. Повтор после F5 уходит с тем же ключом, иначе комментариев станет два.'); await answered(again); const third = await card(open, { clear: false }); same(field(third).value, '', 'Записано: черновика больше нет.');
  }),
  'comments-draft': live(async open => {
    const view = await card(open); await write(view, 'Недописанная мысль'); await view.go(OTHER); await view.answer(issue(31)); same(field(view).value, '', 'У другой заявки свой черновик.'); await write(view, 'Недописанное о другой'); await view.go('/issues'); await view.go(PAGE); same(field(view).value, 'Недописанная мысль', 'Вернулись: набранное дождалось.');
    const again = await card(open, { clear: false }); same(field(again).value, 'Недописанная мысль', 'Пережило и F5.'); await leave(again); await again.reply(sent(again, 'DELETE', SESSION)); await introduceAs(again, 'ivan'); await again.go(PAGE); await again.answer(PATH); same([field(again).value, await again.shown('.comments-loading', '.comments-empty')], ['', ['.comments-loading']], 'Вошёл Иван. Мысль Ольги ему не показывают, а прочитанное ею читают заново.');
    await write(again, 'Недописанное Иваном'); await leave(again); await again.reply(sent(again, 'DELETE', SESSION)); await introduceAs(again, 'olga'); await again.go(PAGE); await again.answer(PATH); same(field(again).value, 'Недописанная мысль', 'Ольга вошла снова: её черновик на месте.'); const before = drafts(); await write(again, ''); same(drafts(), before - 1, 'Текст стёрли — черновика нет и в браузере.');
  }),
  'comments-late': live(async open => {
    const view = await card(open); await write(view, 'О первой заявке'); await send(view); const [post] = posts(view); await view.go(OTHER); await view.answer(issue(31)); await view.answer(`${issue(31)}/comments`); same([field(view).value, field(view).readOnly, troubles(view)], ['', false, ''], 'Открыли другую заявку, ответ о первой ещё в пути. Поле второй пустое и доступное.');
    await write(view, 'О второй'); await view.reply(post); same([field(view).value, texts(view).length], ['О второй', 0], 'Ответ пришёл о первой заявке. На странице второй он ничего не меняет.'); await view.go(PAGE); await reads(view); same([field(view).value, texts(view)], ['', ['О первой заявке']], 'Вернулись к первой: комментарий есть, черновика нет.');
    const quick = await card(open, { said: [['ivan', 'О первой']] }), second = `${issue(31)}/comments`; quick.colleague('POST', second, { text: 'О второй' }, 'ivan'); await quick.go(OTHER); await quick.answer(issue(31)); await quick.answer(second); await reads(quick); await quick.go(PAGE); await quick.settle(5); const [slow] = quick.asks(COMMENTS); await quick.go(OTHER); await quick.settle(5); if (quick.asks(second).length) await quick.answer(second); if (slow?.state === 'pending') await quick.reply(slow); same(texts(quick), ['О второй'], 'Человек быстро переходит между заявками. Опоздавшие комментарии первой не показывают под второй.');
    const back = await card(open); await write(back, 'Ушли и вернулись'); await send(back); await back.go('/issues'); await back.go(PAGE); await reads(back); same(field(back).value, 'Ушли и вернулись', 'Вернулись раньше ответа: чем кончилось, ещё неизвестно, и текст на месте.'); await send(back); same(new Set(posts(back).map(keyOf)).size, 1, 'Нажали ещё раз. Второй запрос либо не уходит, либо повторяет прежний ключ.');
    for (const entry of waiting(back, 'POST', COMMENTS)) await back.reply(entry); await reads(back); same([kept(back), texts(back), field(back).value], [['Ушли и вернулись'], ['Ушли и вернулись'], ''], 'Комментарий один, поле пустое.');
  }),
  'comments-live': live(async open => {
    const view = await card(open, { online: true }); field(view).focus(); await write(view, 'Печатаю своё'); view.colleague('POST', COMMENTS, { text: 'Уже чиню.' }, 'ivan'); await view.tell('ISS-032'); same(await view.shown('.comments-loading', '.comments-failed'), [], 'Коллега написал. Перечитывают молча.'); const typing = field(view); await view.answer(COMMENTS);
    same([texts(view), field(view).value, document.activeElement === typing && typing.isConnected], [['Уже чиню.'], 'Печатаю своё', true], 'Комментарий коллеги появился сам. Набранное и фокус на месте.'); await reads(view); await view.settle();
    await send(view); const [post] = posts(view), done = post.process(); await view.tell('ISS-032'); if (view.asks(COMMENTS).length) await view.answer(COMMENTS); await view.reply(post, done); same(texts(view), ['Уже чиню.', 'Печатаю своё'], 'Событие о своей записи пришло раньше ответа на неё. Комментарий всё равно один.'); await reads(view); await view.settle(); await reads(view); same(texts(view), ['Уже чиню.', 'Печатаю своё'], 'И после того, как список перечитали.');
    await view.settle(); const old = view.http.peek(COMMENTS); await view.tell('ISS-032'); const slow = view.asks(COMMENTS)[0]; await write(view, 'Ещё одно'); await send(view); await reply(view, 'POST', COMMENTS); if (slow?.state === 'pending') await view.reply(slow, { status: 200, body: old }); same(texts(view).at(-1), 'Ещё одно', 'Чтение началось до записи, а кончилось после. Прежний список не должен спрятать только что написанное.');
  }),
  'comments-rights': live(async open => {
    const said = [['ivan', 'От Ивана'], ['olga', 'От Ольги']], ivan = await card(open, { said, login: 'ivan' }); same([button(ivan, 'От Ивана') !== null, button(ivan, 'От Ольги') !== null], [true, false], 'Иван удаляет только своё: у чужого комментария нет .remove-comment.');
    const olga = await card(open, { said }), names = ['От Ивана', 'От Ольги'].map(text => { const found = button(olga, text); ok(found, `Ольга — администратор и может удалить любой. Нет .remove-comment у «${text}».`); return nameOf(found); }); ok(names[0].includes('Иван Серов') && names[1].includes('Ольга Климова') && names.every(name => /\d\d:\d\d/.test(name)), `Из двух кнопок «Удалить» вслух не понять, где чья. Назовите в имени кнопки автора и время. Сейчас: ${JSON.stringify(names)}.`);
  }),
  'comments-remove': live(async open => {
    const said = [['ivan', 'Первый'], ['ivan', 'Второй'], ['olga', 'Третий']], view = await card(open, { said }), path = `${COMMENTS}/1`; view.leaving = false; await press(view, button(view, 'Первый')); same([view.questions.length, all(view, 'DELETE', path).length], [1, 0], 'Вернуть комментарий нельзя, поэтому сначала вопрос. Передумали — запроса нет.');
    view.leaving = true; const pressed = button(view, 'Первый'); await press(view, pressed); await view.click(pressed); await view.settle(5); same([all(view, 'DELETE', path).length, pressed.getAttribute('aria-disabled'), document.activeElement === pressed], [1, 'true', true], 'Нажали дважды, а запрос один. Кнопка — aria-disabled, фокус на ней.');
    await reply(view, 'DELETE', path); same([texts(view), document.activeElement?.closest('.comments') !== null && !lost()], [['Второй', 'Третий'], true], 'Удалён: комментария нет сразу, хотя список ещё перечитывают. Кнопка исчезла, а фокус остался в разделе .comments.'); await reads(view);
    await press(view, button(view, 'Второй')); field(view).focus(); await reply(view, 'DELETE', `${COMMENTS}/2`); same([texts(view), document.activeElement === field(view)], [['Третий'], true], 'Пока шёл запрос, человек перешёл в поле. Забирать оттуда фокус нельзя.'); await reads(view);
    view.colleague('DELETE', `${COMMENTS}/3`); await press(view, button(view, 'Третий')); await reply(view, 'DELETE', `${COMMENTS}/3`); same([texts(view), view.texts('.comments .problem')], [[], []], 'Коллега успел раньше, сервер ответил 404. Этого человек и хотел: комментария нет, жаловаться не на что.');
  }),
  'comments-kept': live(async open => {
    const view = await card(open, { said: [['ivan', 'Останется']] }), remove = async given => { await press(view, button(view, 'Останется')); await reply(view, 'DELETE', `${COMMENTS}/1`, given); return view.texts('.comments .problem').join(' '); };
    same([(await remove(FORBIDDEN)).includes('Недостаточно прав.'), texts(view), button(view, 'Останется').getAttribute('aria-disabled')], [true, ['Останется'], 'false'], 'Сервер не разрешил: причина в .problem, комментарий на месте, кнопка снова работает.'); const unclear = await remove(PROXY); ok(/не удалось узнать|неизвестно/i.test(unclear), `504: удалён ли комментарий, неизвестно. Сейчас сказано «${unclear}».`);
  }),
  'comments-focus': live(async open => {
    const view = await card(open, { said: [['ivan', 'Удалит автор'], ['ivan', 'Останется']], online: true }); button(view, 'Удалит автор').focus(); view.colleague('DELETE', `${COMMENTS}/1`, undefined, 'ivan'); await view.tell('ISS-032'); await view.answer(COMMENTS); same([texts(view), lost()], [['Останется'], false], 'Фокус стоял на кнопке, а комментарий удалил его автор. Фокус не должен пропасть вместе с кнопкой.');
    await reads(view); await view.settle(); const stays = button(view, 'Останется'); stays.focus(); view.colleague('POST', COMMENTS, { text: 'Новый' }, 'ivan'); await view.tell('ISS-032'); await view.answer(COMMENTS); same([texts(view), document.activeElement === stays], [['Останется', 'Новый'], true], 'Список перечитали, а этот комментарий не изменился. Его строка и фокус на его кнопке остаются прежними.');
  }),
  'comments-session': live(async open => {
    const view = await card(open, { online: true }); await write(view, 'Вход закончился'); view.http.expire(); await send(view); await view.reply(posts(view)[0]); same([box(view) !== null, field(view).value], [true, 'Вход закончился'], 'Вход закончился, когда человек нажал «Отправить»: открылось окно, текст на месте.');
    await enter(view); const second = sent(view, 'POST', COMMENTS); same([keyOf(second) === keyOf(posts(view)[0]), token(second) === cookie()], [true, true], 'Вошли: тот же запрос ушёл ещё раз, с прежним ключом и новой меткой.'); await answered(view); same([texts(view), field(view).value], [['Вход закончился'], ''], 'Записано.');
    view.http.expire(); await write(view, 'Не сейчас'); await send(view); await view.reply(posts(view)[2]); await view.click(inBox(view, '.later')); await view.settle(5); same([box(view), field(view).value, field(view).readOnly, troubles(view).includes('Войдите')], [null, 'Не сейчас', false, true], '«Не сейчас»: окно закрылось, текст на месте, причина под полем.');
    const calm = await card(open, { said: [['ivan', 'Привет']], online: true }); calm.http.expire(); await calm.tell('ISS-032'); await calm.answer(COMMENTS); same([box(calm), texts(calm)], [null, ['Привет']], 'Комментарии перечитывала сама страница. Из-за этого окно не открывают, и прочитанное не прячут.');
  }),
  'comments-axe': live(async open => {
    const clean = async (view, where) => same(await violations(view.element), [], `axe находит нарушения: ${where}.`), view = await card(open, { said: [['ivan', 'Первый'], ['olga', 'Второй']] }); await clean(view, 'комментарии и пустое поле'); await send(view); await clean(view, 'ошибка под полем');
    await write(view, 'я'.repeat(990)); await send(view); await reply(view, 'POST', COMMENTS, PROXY); await clean(view, 'неизвестный итог'); await press(view, button(view, 'Первый')); await reply(view, 'DELETE', `${COMMENTS}/1`, FORBIDDEN); await clean(view, 'отказ в удалении');
    const failed = await open(PAGE); await failed.answer(PATH); await failed.fail(COMMENTS, 503, 'Сервер перегружен.'); await clean(failed, 'комментарии не загрузились');
  }),
};

const release = {
  'release-code': live(quiet(async open => {
    const list = await open('/issues'); await list.answer(LIST, DOWN); ok(list.text('.failed').includes(CODE), `Сервер ответил 500 и назвал код обращения в X-Request-Id: ${CODE}. По нему случай найдут в журнале. Сейчас на экране: «${list.text('.failed')}».`);
    const agreed = await open('/issues'); await agreed.answer(LIST, { ...FORBIDDEN, headers: DOWN.headers }); same([agreed.text('.failed').includes('Недостаточно прав.'), agreed.text('.failed').includes(CODE)], [true, false], 'Отказ по договору человек понимает и сам. Код здесь только пугает.');
    const off = await open('/issues'); await off.offline(LIST); ok(!/null|undefined|код/i.test(off.text('.failed')), `Связи нет, ответа нет, кода тоже нет. Сейчас: «${off.text('.failed')}».`);
    const view = await card(open); await write(view, 'Сервер сломался'); await send(view); await reply(view, 'POST', COMMENTS, DOWN); ok(view.text('.comment-form .unknown').includes(CODE), 'Записан ли комментарий, неизвестно, и сервер назвал код обращения. Покажите его в .unknown.');
    const created = await open('/issues/new'); await created.typed({ title: 'Сервер сломался' }); await created.checked(); await created.submit(); await created.settle(5); await reply(created, 'POST', LIST, DOWN); ok(created.text('.unknown').includes(CODE), 'То же с новой заявкой: код обращения — в .unknown.');
  })),
  'release-newer': withRelease(async (open, server) => {
    const view = await open('/issues'); await view.answer(LIST); same(view.has('.newer'), false, 'Версия на сервере та же, сообщать не о чем.'); server.release = 'BBBBBBBB'; showTab(false); showTab(true); await view.settle(20); same([view.has('.newer'), view.has('.newer .update'), view.all('.issue-row').length], [true, true, 10], 'Вышла новая версия, и человек вернулся на вкладку: в шапке .newer с кнопкой .update. Сама страница не обновляется.');
  }),
  'release-trouble': withRelease(quiet(async open => {
    const { Component } = await import('@angular/core'), view = await open('/issues'); await view.answer(LIST); let tries = 0; const Page = Component({ selector: 'late-page', template: '<h1>Открылась</h1>' })(class {});
    view.router.resetConfig([{ path: 'late', loadComponent: () => tries++ ? Promise.resolve(Page) : Promise.reject(new TypeError('Failed to fetch dynamically imported module: /chunk-CCCCCCCC.js')) }, ...view.router.config]); await view.router.navigateByUrl('/late').catch(() => null); await view.settle(20);
    same([view.has('.trouble'), view.has('.trouble .again'), view.url(), view.all('.issue-row').length], [true, true, '/issues', 10], 'Файл страницы не загрузился, а версия прежняя. Промолчать нельзя: сообщение в .trouble с кнопкой .again, прежняя страница на месте.');
    await view.click('.trouble .again'); await view.settle(20); same([view.text('h1'), view.has('.trouble')], ['Открылась', false], 'Вторая попытка удалась: страница открыта, сообщения нет.');
  })),
  'release-crash': live(quiet(async open => {
    const { ErrorHandler } = await import('@angular/core'), before = Object.getOwnPropertyDescriptor(navigator, 'sendBeacon'), reports = [];
    Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: (url, body) => { reports.push({ url, body }); return true; } });
    try {
      const view = await open('/issues'); view.inject(ErrorHandler).handleError(new Error('Проверочный сбой')); same(reports.map(({ url }) => url), ['/api/crashes'], 'Необработанная ошибка дошла до ErrorHandler, и отчёт о ней ушёл на /api/crashes.');
      const text = await new Response(reports[0].body).text(); ok(text.includes('Проверочный сбой'), `В отчёте нет текста ошибки: ${text}.`);
    } finally { if (before) Object.defineProperty(navigator, 'sendBeacon', before); else delete navigator.sendBeacon; }
  })),
};

const { own, accepts, ...earlier } = Object.fromEntries(Object.entries(stage10['w18-workshop-ex1'].checks).filter(([name]) => !name.startsWith('catches-')));

export const stage11 = {
  'w19-workshop-ex1': component({
    ...inWorld(SPRING, { ...comments, ...release }), ...earlier,
    own: ownSpecs([app('comments.spec.ts')], { minimum: 8, ...spec }),
    ...specSuite({
      application: 'w19-workshop-ex1', spec: app('comments.spec.ts'), minimum: 8, ...spec,
      broken: {
        key: ['повтор после потерянного ответа уходит с тем же ключом.', app('comment-drafts.ts'), 'draft.keys[text] ?? newKey()', 'newKey()'],
        text: ['после отказа набранный текст остаётся в поле.', app('comment-drafts.ts'), '{ ...tried, failure: failureOf(error) }', '{ ...EMPTY, failure: failureOf(error) }'],
        empty: ['пустой комментарий не уходит.', app('comment-form.ts'), "left === LONGEST ? 'Напишите что-нибудь.' : ", ''],
        twice: ['событие пришло раньше ответа, и комментарий всё равно один.', app('comment.service.ts'), 'known.some(({ id }) => id === added.id) ? known : [...known, added]', '[...known, added]'],
        typing: ['чужой комментарий не забирает фокус у того, кто печатает.', app('issue-comments.html'), '<app-comment-form [issue]="id()" />', '@for (now of [comments()]; track now) { <app-comment-form [issue]="id()" /> }'],
        draft: ['у каждой заявки свой черновик.', app('comment-drafts.ts'), '`comment-draft:${owner}:${issue}`', '`comment-draft:${owner}`'],
        rights: ['чужой комментарий сотруднику удалить не предлагают.', app('comment-item.ts'), 'this.session.isAdmin() || ', 'this.session.user() !== null || '],
        focus: ['комментарий исчез вместе с кнопкой, а фокус остался в разделе.', app('issue-comments.ts'), 'if (!at.isConnected) this.head().nativeElement.focus();', ''],
      },
    }),
  }, app('app.config.ts'), ['app.config.ts', 'app.html', 'app.ts', 'issue-detail.ts', 'issue-detail.html'].map(app), {
    startFrom: 'w18-workshop-ex1',
    creates: [
      'comment.schema.ts', 'comment.service.ts', 'comment-drafts.ts', 'comment-form.ts', 'comment-form.html', 'comment-item.ts', 'comment-item.html', 'issue-comments.ts', 'issue-comments.html', 'comments.spec.ts',
      'new-release.ts', 'crash-reports.ts', 'release-notice.ts', 'follow.ts', 'or-null.ts', 'issue.service.ts', 'read-cache.ts', 'questions.ts', 'problem.ts', 'failure.ts', 'issue-editor.html', 'issue-editor.spec.ts', 'steps-page.html',
    ].map(app),
    library: [app('issue-query.ts')], optional: [app('views/index.ts')], timeoutMs: 120000, parts: 4,
  }),
  'w19-workshop-ex2': target({
    ...browserSuite({
      application: 'w19-workshop-ex1', spec: 'comments.spec.ts', minimum: 5,
      broken: {
        live: ['чужой комментарий появляется сам. Сейчас его видно только после F5.', 'main.js', 'this.memory.read(issue, silent), this.live.reasons$, this.written$', 'this.memory.read(issue, silent), this.written$, this.written$'],
        typing: ['чужой комментарий не мешает печатать. Сейчас он уводит фокус на заголовок раздела.', 'main.js', 'this.listed()?.nativeElement.contains(at)', '(afterNextRender(() => this.head().nativeElement.focus(), { injector }), false)'],
        key: ['повтор после потерянного ответа не создаёт второго комментария. Сейчас у каждой попытки свой ключ.', 'main.js', '?? newKey(), tried', '&& null || newKey(), tried'],
        session: ['после пароля комментарий уходит сам. Сейчас повтор уходит с меткой прежнего входа, и сервер отказывает.', 'main.js', 'setHeaders: { "X-XSRF-TOKEN": fresh }', 'setHeaders: {}'],
        enter: ['Ctrl+Enter отправляет комментарий. Сейчас не делает ничего.', 'main.js', '"keydown.control.enter", function CommentForm_', '"keydown.control.off", function CommentForm_'],
        mouse: ['удалить комментарий можно без мыши. Сейчас кнопка видна только под указателем.', 'styles.css', null, '.comment:not(:hover) .remove-comment { visibility: hidden; }'],
        focus: ['после удаления фокус остаётся в разделе. Сейчас он пропадает вместе с кнопкой.', 'main.js', 'if (!at.isConnected)', 'if (false)'],
        wide: ['длинная ссылка не раздвигает страницу на телефоне. Сейчас раздвигает.', 'styles.css', null, '.comment-text { overflow-wrap: normal; }'],
      },
    }),
  }, { file: 'comments.spec.ts', kind: 'project', timeoutMs: 180000 }),
};
