import { assertUiTypes } from '../type-check.mjs';
import { need, ok, same, tick, unchanged } from './define.mjs';
import { component, emitted, render } from './render.mjs';
import { server } from './server.mjs';

/** Any answer a server, a proxy or nobody could give. */
async function answered(status, error, headers = {}) {
  const { HttpErrorResponse, HttpHeaders } = await import('@angular/common/http');
  return new HttpErrorResponse({ status, error, url: '/api/issues', headers: new HttpHeaders(headers) });
}
const ours = (type, status, more = {}) => ({ type: `urn:tracker:${type}`, title: 'Title', status, ...more });

/** The page of the lesson. Every answer is given by the check. */
async function creation(solution) {
  need(solution, 'NewIssuePage'); const api = await server({ spring: true, hold: true }), view = await render(solution.NewIssuePage, { providers: api.providers });
  const shown = selector => view.all(selector).length ? view.text(selector) : '';
  return {
    view, api, shown, key: entry => entry.headers['idempotency-key'],
    async enter(title, description = '') { await view.type('#title', title); await view.type('#description', description); },
    async send() { await view.click('.create'); if (!api.requests.length) throw new Error('Нажали «Создать», а запрос не ушёл.'); return api.requests.at(-1); },
    async told(action) { action(); await view.stable(); },
  };
}
const LOST = 'Не удалось узнать, создана ли заявка. Нажмите «Создать» ещё раз: вторая не появится.';

/** The editor over ISS-032. A colleague writes straight into the server's memory; every answer is given by the check. */
async function editing(solution) {
  need(solution, 'IssueEditor'); const api = await server({ spring: true, hold: true }), path = '/api/issues/ISS-032', now = () => api.model.issues.find(({ id }) => id === 'ISS-032');
  const view = await render(solution.IssueEditor, { inputs: { issue: { ...now() } }, providers: api.providers }), saved = emitted(view, 'saved');
  const shown = selector => view.all(selector).length ? view.text(selector) : '';
  return {
    view, api, now, shown, saved,
    colleague(changes) { const { status, body } = api.model.respond({ method: 'PATCH', path, query: {}, headers: {}, body: { ...changes, version: now().version } }); if (status !== 200) throw new Error(`Правка коллеги не прошла: ${JSON.stringify(body)}`); },
    async save() { const before = api.requests.length; await view.click('.save'); return api.requests[before]; },
    async told(action) { action(); await view.stable(); await tick(); await view.stable(); },
    sent: () => api.requests.map(({ body }) => body), last: () => api.last(),
    asked: () => view.all('.dispute').map(item => [item.dataset.field, item.querySelector('.theirs').textContent]),
    form: () => ['#title', '#description', '#priority'].map(selector => view.find(selector).value),
    choice: async (field, side) => { await view.click(`[data-field=${field}] .${side}`); },
  };
}
const START = ['Зависает страница со ста заявками', 'Прокрутка дёргается на старых ноутбуках.', 'HIGH'], DECIDE = 'Решите, чьи правки оставить.';

export const week18 = {
  'w18-01-ex1': component({
    agreed: async solution => {
      need(solution, 'problemOf');
      for (const [kind, status, detail] of [['invalid', 400, 'Проверьте поля.'], ['not-found', 404, 'Заявка не найдена.'], ['conflict', 409, 'Пока вы правили, это изменил кто-то другой.'], ['unauthorized', 401, 'Войдите, чтобы продолжить.'], ['forbidden', 403, 'Недостаточно прав.'], ['csrf', 403, 'Страница устарела. Обновите её.']]) {
        const problem = solution.problemOf(await answered(status, ours(kind, status, { detail })));
        same({ kind: problem.kind, status: problem.status, text: problem.text }, { kind, status, text: detail }, `Отказ urn:tracker:${kind} прочитан неверно.`);
      }
    },
    status: async solution => {
      need(solution, 'problemOf'); const problem = solution.problemOf(await answered(409, ours('conflict', 200, { detail: 'Уже изменено.' })));
      same(problem.status, 409, 'Ответ пришёл со статусом 409, а в теле написано 200. Верить нужно ответу.');
    },
    strangers: async solution => {
      need(solution, 'problemOf'); const secret = 'could not execute statement [insert into issues]';
      for (const [status, body, text] of [[500, { title: 'Internal Server Error', status: 500, detail: secret }, 'На сервере произошла ошибка. Попробуйте ещё раз.'], [400, { status: 400, detail: 'Failed to read request' }, 'Сервер не принял запрос (400). Обновите страницу.'], [418, { type: 'https://other.example/teapot', detail: secret }, 'Сервер не принял запрос (418). Обновите страницу.'], [503, { type: 'about:blank', detail: secret }, 'Сервер сейчас не отвечает. Попробуйте ещё раз позже.'], [400, { type: 'xurn:tracker:invalid', detail: secret, errors: [{ field: 'title', message: secret }] }, 'Сервер не принял запрос (400). Обновите страницу.']]) {
        const problem = solution.problemOf(await answered(status, body)); same({ kind: problem.kind, text: problem.text, fields: problem.fields }, { kind: 'unclear', text, fields: {} }, `Отказ ${status} с type ${body.type ?? '(нет)'}: о нём не договаривались, его detail человеку не показывают.`);
      }
    },
    newcomer: async solution => {
      need(solution, 'problemOf'); const problem = solution.problemOf(await answered(422, ours('quota', 422, { detail: 'На сегодня хватит.' })));
      same({ kind: problem.kind, text: problem.text }, { kind: 'unclear', text: 'На сегодня хватит.' }, 'urn:tracker:quota: сервер обновили раньше страницы. Имя незнакомо, но detail написан для человека.');
    },
    odd: async solution => {
      need(solution, 'problemOf');
      for (const body of ['<html><h1>502 Bad Gateway</h1></html>', null, undefined, '', 0, [], ['urn:tracker:invalid'], { type: 5 }, { type: null, detail: 'x' }, new Blob(['{}'])]) {
        let problem; try { problem = solution.problemOf(await answered(502, body)); } catch (error) { throw new Error(`problemOf упал на теле ${JSON.stringify(body)}: ${error.message}`); }
        same({ kind: problem.kind, text: problem.text, fields: problem.fields }, { kind: 'unclear', text: 'Сервер сейчас не отвечает. Попробуйте ещё раз позже.', fields: {} }, `Тело ${JSON.stringify(body)} со статусом 502.`);
      }
      for (const detail of [undefined, null, '', 7, { text: 'x' }]) same(solution.problemOf(await answered(404, ours('not-found', 404, { detail }))).text, 'Сервер не принял запрос (404). Обновите страницу.', `type верный, а detail — ${JSON.stringify(detail)}: нужен текст по статусу.`);
    },
    fields: async solution => {
      need(solution, 'problemOf'); const of = async errors => solution.problemOf(await answered(400, ours('invalid', 400, { detail: 'Проверьте поля.', errors }))).fields;
      same(await of([{ field: 'title', message: 'Короткое.' }, { field: 'items[1].minutes', message: 'Много.' }, { field: 'title', message: 'Занято.' }]), { title: ['Короткое.', 'Занято.'], 'items[1].minutes': ['Много.'] }, 'У поля может быть несколько текстов, порядок — как в ответе.');
      for (const errors of [undefined, null, 'x', {}, [null, 'x', 5, [], { field: 'title' }, { message: 'Текст' }, { field: 1, message: 'Текст' }, { field: 'title', message: null }]]) same(await of(errors), {}, `errors: ${JSON.stringify(errors)}. Записи другого вида пропускают.`);
    },
    absent: async solution => {
      need(solution, 'problemOf', 'outcomeUnknown'); const offline = solution.problemOf(await answered(0, new Event('error')));
      same({ kind: offline.kind, status: offline.status, text: offline.text, requestId: offline.requestId }, { kind: 'offline', status: 0, text: 'Нет связи с сервером.', requestId: null }, 'Ответа нет, статус 0.');
      for (const error of [new TypeError('x is undefined'), 'строка', null, undefined]) { const { kind, text } = solution.problemOf(error); same({ kind, text }, { kind: 'unclear', text: 'Непредвиденная ошибка. Обновите страницу.' }, `Ошибка не от HTTP: ${error}.`); }
    },
    code: async solution => {
      need(solution, 'problemOf'); same(solution.problemOf(await answered(500, null, { 'X-Request-Id': 'b7730e' })).requestId, 'b7730e', 'Номер берут из заголовка X-Request-Id.');
      same(solution.problemOf(await answered(504, '<html></html>')).requestId, null, 'Заголовка нет — номера нет.');
    },
    outcome: async solution => {
      need(solution, 'problemOf', 'outcomeUnknown');
      for (const [status, unknown] of [[0, true], [500, true], [502, true], [504, true], [400, false], [401, false], [404, false], [409, false], [422, false]]) same(solution.outcomeUnknown(solution.problemOf(await answered(status, status === 409 ? ours('conflict', 409) : null))), unknown, `Статус ${status}: ${unknown ? 'сервер мог успеть выполнить запись' : 'сервер отказал, записи нет'}.`);
    },
    key: solution => {
      need(solution, 'CreationKeys'); const keys = new solution.CreationKeys(), draft = { title: 'Новая', description: '', priority: 'LOW' }, first = keys.for(draft);
      ok(typeof first === 'string' && first.length >= 8, 'for возвращает ключ: непустую строку, которую не угадать.');
      same(keys.for({ ...draft }), first, 'Черновик тот же, хотя объект другой: ключ прежний.');
      const others = [{ ...draft, title: 'Другая' }, { ...draft, description: 'Текст' }, { ...draft, priority: 'HIGH' }].map(other => keys.for(other));
      same(new Set([first, ...others]).size, 4, 'Изменили любое поле — ключ другой.');
      same(keys.for(draft), first, 'Вернулись к первому черновику: его могли успеть создать, поэтому ключ прежний.');
      keys.done(); ok(keys.for(draft) !== first, 'После done() такой же черновик — ещё одна заявка, ключ новый.');
      ok(new solution.CreationKeys().for(draft) !== new solution.CreationKeys().for(draft), 'Ключ случайный: два человека с одинаковым текстом создают две заявки.');
    },
    created: async solution => {
      const { view, api, shown, enter, send, told, key } = await creation(solution); await enter('Не открывается отчёт', 'С утра.'); const first = await send();
      same([first.method, first.path, first.body], ['POST', '/api/issues', { title: 'Не открывается отчёт', description: 'С утра.', priority: 'MEDIUM' }], 'Запрос на создание.'); ok(key(first), 'У запроса нет ключа.');
      same(shown('.state'), 'Создаём…', '.state, пока ответа нет.'); await send(); same(api.requests.length, 1, 'Нажали второй раз, пока первый запрос идёт.');
      await told(() => first.answer()); same([shown('.state'), view.all('.failed').length, view.find('#title').value], ['Создана заявка ISS-033.', 0, ''], 'После создания: .state, .failed, поле названия.');
      await enter('Не открывается отчёт', 'С утра.'); const again = await send(); ok(again !== first, 'После создания можно создать следующую.'); ok(key(again) !== key(first), 'Заявка уже создана. Точно такой же текст — новая заявка с новым ключом.');
      await told(() => again.answer()); same(shown('#title-error'), 'Заявка с таким названием уже есть.', 'Отказ сервера у поля «Название».');
    },
    refused: async solution => {
      const { view, shown, enter, send, told } = await creation(solution); await enter('ab', 'x'.repeat(2001)); const first = await send(); await told(() => first.answer());
      same([shown('#title-error'), shown('#description-error')], ['От 3 до 120 символов без пробелов по краям.', 'Не более 2000 символов.'], 'Тексты стоят у своих полей.');
      same([shown('.failed'), shown('.state'), view.all('.code').length], ['Проверьте отмеченные поля.', '', 0], 'Отказ по договору: .failed, .state и .code.');
      const more = await send(); await told(() => more.fail(400, 'Проверьте поля.', { title: ['Занято.'], team: ['Команда уже закрыта.'] })); same(shown('.failed'), 'Команда уже закрыта. Проверьте отмеченные поля.', 'Для поля team на форме места нет.');
      const homeless = await send(); await told(() => homeless.fail(400, 'Проверьте поля.', { team: ['Команда уже закрыта.'] })); same(shown('.failed'), 'Команда уже закрыта.', 'Отмеченных полей нет, и звать к ним незачем.');
      const taught = await send(); same(view.all('.failed').length, 0, 'Новая попытка началась: прежнего отказа на экране уже нет.');
      await told(() => taught.fail(403, 'Недостаточно прав.', {}, { type: 'forbidden' })); same([shown('.failed'), view.all('.code').length], ['Недостаточно прав.', 0], 'Отказ, о котором договорились.');
    },
    lost: async solution => {
      const { view, api, shown, enter, send, told, key } = await creation(solution); await enter('Пропал ответ'); const first = await send(); await told(() => first.lose(504));
      same(shown('.failed'), LOST, 'Прокси не дождался ответа (504), а заявка на сервере есть.'); same(view.find('#title').value, 'Пропал ответ', 'Набранное остаётся.');
      const again = await send(); same(key(again), key(first), 'Повтор того же черновика — тот же ключ.'); await told(() => again.answer()); same([shown('.state'), view.all('.failed').length], ['Создана заявка ISS-033.', 0], 'Повтор нашёл уже созданную заявку.');
    },
    support: async solution => {
      const { view, shown, enter, send, told } = await creation(solution); await enter('Код обращения'); const first = await send(); await told(() => first.answer({ status: 500, body: { status: 500, error: 'Internal Server Error' }, headers: { 'X-Request-Id': 'b7730e' } }));
      same([shown('.failed p'), shown('.code')], [LOST, 'Код обращения: b7730e'], 'Ошибка 500: текст и номер.');
      const odd = await send(); await told(() => odd.answer({ status: 400, body: { status: 400, detail: 'Failed to read request' }, headers: { 'X-Request-Id': 'c1' } })); same([shown('.failed p'), shown('.code')], ['Сервер не принял запрос (400). Обновите страницу.', 'Код обращения: c1'], 'Отказ без договора: текст по статусу и номер.');
      const broken = await send(); await told(() => broken.offline()); same([shown('.failed'), view.all('.code').length], [LOST, 0], 'Нет связи: номера тоже нет.');
    },
    types: (_solution, context) => assertUiTypes(context, `import { problemOf, outcomeUnknown, type Problem, type ProblemKind } from './problem';
import { CreationKeys } from './creation-key';
const problem: Problem = problemOf(new Error('x')); const kinds: ProblemKind[] = ['invalid', 'not-found', 'conflict', 'unauthorized', 'forbidden', 'csrf', 'offline', 'unclear'];
const known: boolean = outcomeUnknown(problem), key: string = new CreationKeys().for({ title: 'a', description: '', priority: 'LOW' }), texts: readonly string[] | undefined = problem.fields['title'];
// @ts-expect-error такого вида отказа нет
const wrong: ProblemKind = 'broken';
// @ts-expect-error разобранный отказ не меняют
problem.status = 1;
void [kinds, known, key, texts, wrong];`),
  }, 'new-issue.ts', ['problem.ts', 'creation-key.ts', 'new-issue.ts'], { timeoutMs: 40000 }),
  'w18-02-ex1': component({
    merge: solution => {
      need(solution, 'merge'); const base = { a: 1, b: 1, c: 1, d: 1, e: 1 }, mine = { a: 1, b: 2, c: 1, d: 2, e: 2 }, theirs = { a: 1, b: 1, c: 3, d: 2, e: 3 };
      const got = unchanged(([from, my, other]) => solution.merge(from, my, other), [base, mine, theirs], 'merge меняет свои аргументы.');
      same(got.value, { a: 1, b: 2, c: 3, d: 2, e: 2 }, 'Поля: a не менял никто, b — только я, c — только коллега, d — оба одинаково, e — оба по-разному.');
      same([got.arrived, got.disputed], [['c'], ['e']], 'arrived — только коллега, disputed — оба по-разному.');
      const back = solution.merge({ text: 'было' }, { text: 'моё' }, { text: 'было' }); same([back.value, back.arrived, back.disputed], [{ text: 'моё' }, [], []], 'Коллега поле не трогал: спора нет.');
      same(solution.merge({ text: 'было', done: true }, { text: 'было', done: true }, { text: '', done: false }), { value: { text: '', done: false }, arrived: ['text', 'done'], disputed: [] }, 'Пустая строка и false — тоже значения.');
    },
    sends: async solution => {
      const { view, sent, save, told, shown, saved, form } = await editing(solution); same(form(), START, 'Форма заполнена из входа issue.');
      same([await save(), shown('.state')], [undefined, 'Изменений нет.'], 'Менять нечего: запроса нет.');
      await view.type('#description', 'Проверили на пяти.'); const first = await save(); ok(first, 'Описание изменили, нажали «Сохранить», а запрос не ушёл.');
      same([first.method, first.path, first.body], ['PATCH', '/api/issues/ISS-032', { description: 'Проверили на пяти.', version: 0 }], 'Запрос: только изменённое и версия.'); same([shown('.state'), await save()], ['Сохраняем…', undefined], 'Пока ответа нет, второй запрос не уходит.');
      await told(() => first.answer()); same([shown('.state'), saved.length, saved[0]?.version], ['Сохранено.', 1, 1], 'После ответа: .state и событие saved.');
      await view.type('#title', 'Новое название'); const second = await save(); same(second?.body, { title: 'Новое название', version: 1 }, 'Вторая правка подряд отсчитывается от сохранённой заявки.'); await told(() => second.answer()); same(sent().length, 2, 'Запросов');
    },
    joined: async solution => {
      const { view, colleague, save, told, shown, now, sent, form, saved, last } = await editing(solution); colleague({ priority: 'LOW' }); await view.type('#description', 'Моё описание.');
      await save(); await told(() => last().answer()); same(sent(), [{ description: 'Моё описание.', version: 0 }, { description: 'Моё описание.', version: 1 }], 'Коллега изменил только срочность, спорить не о чем: после 409 страница отправляет сама, уже с новой версией.');
      same([shown('.news'), shown('.state')], ['Коллега изменил: срочность. Форма уже обновлена.', 'Сохраняем…'], '.news и .state между двумя запросами.');
      await told(() => last().answer()); same([now().priority, now().description, form()[2], shown('.state'), saved.length], ['LOW', 'Моё описание.', 'LOW', 'Сохранено.', 1], 'На сервере остались обе правки, в форме — тоже: срочность, описание, срочность в форме, .state, число событий saved.');
      await view.type('#title', 'Ещё одна правка'); await save(); same(shown('.news'), '', 'Новое нажатие «Сохранить» убирает прежнюю .news.');
    },
    disputed: async solution => {
      const { view, colleague, save, told, shown, now, sent, form, last, asked, choice } = await editing(solution); colleague({ description: 'Коллега написал своё.', title: 'Коллега переименовал' });
      await view.type('#description', 'Я написал своё.'); await save(); await told(() => last().answer());
      same(sent().length, 1, 'Описание изменили оба: без человека второй запрос не отправляют. Запросов'); same([asked(), shown('.state')], [[['description', 'Коллега написал своё.']], DECIDE], 'Споры на странице и .state.');
      same([form(), shown('.news')], [['Коллега переименовал', 'Я написал своё.', 'HIGH'], 'Коллега изменил: название. Форма уже обновлена.'], 'Моё остаётся в поле, бесспорное уже в форме.');
      ok(document.activeElement?.matches('.dispute .keep-mine'), 'Фокус — на первой кнопке «Оставить моё».');
      same([await save(), sent().length], [undefined, 1], 'Спор не решён, а запрос ушёл.'); same(shown('.state'), DECIDE, '.state после «Сохранить» с нерешённым спором.');
      await choice('description', 'keep-mine'); same([asked(), form()[1], shown('.state')], [[], 'Я написал своё.', ''], 'Оставили моё: споры, поле, .state.'); ok(document.activeElement?.matches('.save'), 'Споров больше нет: фокус — на «Сохранить».');
      await save(); same(sent()[1], { description: 'Я написал своё.', version: 1 }, 'Решение отправляют с версией, которую видели, когда решали.'); await told(() => last().answer()); same([now().title, now().description], ['Коллега переименовал', 'Я написал своё.'], 'На сервере.');
    },
    theirs: async solution => {
      const { view, colleague, save, told, shown, sent, form, last, asked, choice } = await editing(solution); colleague({ description: 'Коллега написал своё.', priority: 'LOW' });
      await view.type('#description', 'Я написал своё.'); await view.type('#priority', 'MEDIUM'); await save(); await told(() => last().answer()); same(asked(), [['description', 'Коллега написал своё.'], ['priority', 'Низкая']], 'Два спора. Срочность показывают словом.');
      await choice('description', 'take-theirs'); same([asked(), form()], [[['priority', 'Низкая']], [START[0], 'Коллега написал своё.', 'MEDIUM']], 'Взяли описание коллеги.'); ok(document.activeElement?.matches('[data-field=priority] .keep-mine'), 'Остался ещё один спор: фокус — на его кнопке «Оставить моё».');
      await choice('priority', 'take-theirs'); same([await save(), shown('.state'), form()[2]], [undefined, 'Изменений нет.', 'LOW'], 'Взяли у коллеги всё: отправлять нечего.'); same(sent().length, 1, 'Запросов');
    },
    unsettled: async solution => {
      const { view, colleague, save, told, sent, last, asked, choice, now } = await editing(solution); colleague({ description: 'Коллега, раз.' }); await view.type('#description', 'Я написал своё.'); await save(); await told(() => last().answer());
      colleague({ priority: 'LOW' }); await view.set({ issue: { ...now() } }); same(asked(), [['description', 'Коллега, раз.']], 'Пришла ещё одна версия, описание в ней прежнее. Спор не решён и должен остаться: иначе моё описание молча затрёт чужое.');
      colleague({ description: 'Коллега, два.' }); await view.set({ issue: { ...now() } }); same(asked(), [['description', 'Коллега, два.']], 'Спор показывает то, что записано сейчас.');
      colleague({ description: 'Я написал своё.' }); await view.set({ issue: { ...now() } }); same(asked(), [], 'Коллега записал то же, что стоит у меня: спорить не о чем.');
      await view.type('#description', 'Я передумал.'); await save(); same(sent().at(-1), { description: 'Я передумал.', version: 4 }, 'Запрос после трёх новых версий.');
    },
    agreed: async solution => {
      const { view, colleague, save, told, shown, sent, saved, last } = await editing(solution); colleague({ description: 'Одно и то же.' }); await view.type('#description', 'Одно и то же.'); await save(); await told(() => last().answer());
      same([sent().length, shown('.state'), saved[0]?.version, view.all('.dispute').length], [1, 'Сохранено.', 1, 0], 'Коллега успел записать то же самое: запросов, .state, версия в saved, споров.');
    },
    crowded: async solution => {
      const { view, colleague, save, told, shown, sent, last } = await editing(solution); await view.type('#description', 'Моё описание.'); colleague({ priority: 'LOW' }); await save();
      for (const priority of ['MEDIUM', 'HIGH', 'LOW', 'MEDIUM']) { if (last().state !== 'pending') break; const request = last(); await told(() => request.answer()); if (last() !== request) colleague({ priority }); }
      same([sent().length, shown('.failed'), shown('.state')], [3, 'Заявку прямо сейчас меняют другие. Попробуйте ещё раз.', ''], 'Коллега каждый раз успевает раньше: запросов на одно нажатие, .failed, .state.');
      same(view.find('#description').value, 'Моё описание.', 'Набранное остаётся.'); await save(); same(sent().length, 4, 'Новое нажатие — новые попытки. Запросов'); await told(() => last().answer()); same([shown('.state'), shown('.failed')], ['Сохранено.', ''], 'Теперь никто не мешал.');
    },
    arriving: async solution => {
      const { view, colleague, shown, form, asked, now, save, last } = await editing(solution); await view.type('#description', 'Печатаю…'); view.find('#description').focus(); colleague({ priority: 'LOW' }); await view.set({ issue: { ...now() } });
      same([form(), shown('.news')], [[START[0], 'Печатаю…', 'LOW'], 'Коллега изменил: срочность. Форма уже обновлена.'], 'Страница узнала о чужой правке раньше, чем человек нажал «Сохранить».');
      colleague({ description: 'Коллега тоже дописал.' }); await view.set({ issue: { ...now() } }); same(asked(), [['description', 'Коллега тоже дописал.']], 'Спор виден ещё до сохранения.'); ok(document.activeElement === view.find('#description'), 'Человек печатает, а фокус увели. Из события фокус не трогают.');
      await view.click('.keep-mine'); await save(); same(last().body, { description: 'Печатаю…', version: 2 }, 'Запрос после решения.');
    },
    late: async solution => {
      const { view, colleague, save, told, form, now, last, shown } = await editing(solution), old = { ...now() }; await view.type('#title', 'Новое название'); await save(); await told(() => last().answer()); const saved = { ...now() }; colleague({ priority: 'LOW' }); await view.set({ issue: { ...now() } });
      same(form()[2], 'LOW', 'Версия 2 принята.'); await view.set({ issue: saved }); same([form(), shown('.news')], [['Новое название', START[1], 'LOW'], 'Коллега изменил: срочность. Форма уже обновлена.'], 'Опоздал ответ с версией 1: его не замечают.');
      await view.set({ issue: old }); same(form()[0], 'Новое название', 'Опоздал ответ с версией 0: его не замечают.');
    },
    typing: async solution => {
      const { view, save, told, form, now, last, shown, asked, sent } = await editing(solution); await view.type('#description', 'Начало'); await save(); await view.type('#description', 'Начало и продолжение');
      await told(() => last().answer()); same([form()[1], shown('.state')], ['Начало и продолжение', 'Сохранено, кроме последних правок.'], 'Пока шёл запрос, человек печатал дальше.'); await save(); same(sent()[1], { description: 'Начало и продолжение', version: 1 }, 'Последние правки уходят следующим запросом.');
      await view.type('#description', 'Начало, продолжение и конец'); const request = last(), echo = { ...now(), description: 'Начало и продолжение', version: 2 }; await view.set({ issue: echo });
      same([asked(), shown('.news'), form()[1]], [[], '', 'Начало, продолжение и конец'], 'Событие о своей же правке пришло раньше ответа на неё. Спорить с собой не о чем.'); await told(() => request.answer()); same([asked(), form()[1], shown('.state')], [[], 'Начало, продолжение и конец', 'Сохранено, кроме последних правок.'], 'Пришёл и сам ответ.');
    },
    spaces: async solution => {
      const { view, save, told, form, last, shown } = await editing(solution); await view.type('#title', '  Новое название  '); await save(); await told(() => last().answer()); same([form()[0], shown('.state'), shown('.news')], ['Новое название', 'Сохранено.', ''], 'Сервер убрал пробелы по краям. Коллега тут ни при чём: поле, .state, .news.');
    },
    restored: async solution => {
      const { view, colleague, save, told, sent, last, api, now, form } = await editing(solution); for (const priority of ['LOW', 'MEDIUM', 'LOW']) colleague({ priority }); await view.set({ issue: { ...now() } }); api.model.issues.splice(api.model.issues.indexOf(now()), 1, { ...now(), priority: 'MEDIUM', version: 1 });
      await view.type('#title', 'Новое название'); await save(); same(last().body.version, 3, 'Запрос отсчитан от версии 3.'); await told(() => last().answer()); same([sent().at(-1), form()[2]], [{ title: 'Новое название', version: 1 }, 'MEDIUM'], 'Базу восстановили из копии, и в отказе версия меньше нашей. Она всё равно верная: это ответ на вопрос «что сейчас».');
    },
    refused: async solution => {
      const { view, save, told, shown, form, last, sent } = await editing(solution); await view.type('#description', 'Набранное');
      for (const [act, text] of [[() => last().fail(404, 'Заявка не найдена.', {}, { type: 'not-found' }), 'Заявка не найдена.'], [() => last().offline(), 'Нет связи с сервером.'], [() => last().fail(500, 'x'), 'На сервере произошла ошибка. Попробуйте ещё раз.'], [() => last().fail(409, 'Уже изменено.', {}, { type: 'conflict', current: { id: 'ISS-032' } }), 'Уже изменено.']]) {
        const before = sent().length; await save(); same([sent().length, shown('.failed')], [before + 1, ''], 'Новая попытка: запросов, .failed.'); await told(act); same([shown('.failed'), shown('.state'), form()[1], sent().length], [text, '', 'Набранное', before + 1], `Отказ «${text}»: .failed, .state, набранное, запросов.`);
      }
    },
    types: (_solution, context) => assertUiTypes(context, `import { merge, type Merged } from './merge';
const base = { title: 'a', minutes: 1 }, merged: Merged<{ title: string; minutes: number }> = merge(base, base, base), minutes: number = merged.value.minutes, arrived: readonly ('title' | 'minutes')[] = merged.arrived;
// @ts-expect-error такого поля нет
merged.value.nothing;
// @ts-expect-error поля разных объектов не соединяют
merge(base, base, { title: 'a' });
void [minutes, arrived];`),
  }, 'issue-editor.ts', ['merge.ts', 'issue-editor.ts'], { timeoutMs: 60000 }),
};
