import { need, ok, same, tick } from './define.mjs';
import { component, emitted, members, render, testing, visit } from './render.mjs';
import { outcome } from './rx.mjs';
import { server } from './server.mjs';
import { tracker } from './tracker.mjs';
import { week09 } from './week-09.mjs';

/** What the person sees in the issue form. */
const fields = view => ({ title: view.find('#title').value, description: view.find('#description').value, priority: view.find('#priority').value });
const EMPTY = { title: '', description: '', priority: 'MEDIUM' };

/** The issue form with the teaching server; the check answers the requests. */
async function withServer(solution, options = {}) {
  need(solution, 'IssueForm');
  const { provideHttpClient } = await import('@angular/common/http'), http = await server({ hold: true, ...options });
  const view = await render(solution.IssueForm, { providers: [provideHttpClient(), ...http.providers] }), settle = async (ms = 5) => { await tick(ms); await view.stable(); };
  return Object.assign(view, {
    http, settle, errors: () => [view.text('#title-error'), view.text('#description-error')], focused: () => document.activeElement?.id ?? '',
    /** The person leaves the field. */
    async leave(selector) { view.find(selector).dispatchEvent(new Event('blur')); await settle(); },
    async reply(action = request => request.answer()) { action(http.last()); await settle(); },
    submit: () => view.click('button[type=submit]'),
  });
}
/** Fields and buttons that the person cannot use now. A disabled fieldset switches off everything inside it. */
const locked = view => ['#title', '#description', '#priority', 'button[type=submit]'].map(selector => { const element = view.find(selector); return element.disabled || element.closest('fieldset[disabled]') !== null; });
/** The page of a new issue among its neighbours, opened from the list. `guard` delays the page of the created issue. */
async function creating(solution, { guard = () => true, title = 'Новая заявка' } = {}) {
  need(solution, 'CreatePage');
  const { core } = await testing(), { provideHttpClient } = await import('@angular/common/http'), http = await server({ hold: true });
  const place = text => core.Component({ selector: 'test-place', template: `<p class="place">${text}</p>` })(class {});
  const routes = [{ path: 'issues', component: place('список') }, { path: 'issues/new', component: solution.CreatePage }, { path: 'issues/:id', component: place('заявка'), canActivate: [guard] }];
  const view = await visit(routes, '/issues', { providers: [provideHttpClient(), ...http.providers] });
  const settle = async (ms = 5) => { await tick(ms); await view.stable(); }, posts = () => http.requests.filter(request => request.method === 'POST');
  const post = () => posts().at(-1) ?? (() => { throw new Error('POST не отправлен.'); })();
  await view.go('/issues/new');
  if (title) { await view.type('#title', title); await tick(320); http.last().answer(); await settle(); }
  return Object.assign(view, {
    http, settle, posts, post, errors: () => [view.text('#title-error'), view.text('#description-error')], focused: () => document.activeElement?.id ?? '',
    /** A new title and the answer that it is free. */
    async retitle(text) { await view.type('#title', text); await tick(320); http.last().answer({ status: 200, body: { taken: false } }); await settle(); },
    submit: () => view.click('button[type=submit]'), async reply(action = request => request.answer()) { action(post()); await settle(); },
  });
}
const TARGET = { id: 'ISS-003', title: 'Фильтр забывает выбор', description: 'Описание.', status: 'OPEN', priority: 'MEDIUM', createdAt: '2026-10-01T08:00:00Z' };
/** The page that edits an issue, opened from the page of this issue. `leaving` is the answer to the question about unsaved changes. */
async function editing(solution, { load = true } = {}) {
  need(solution, 'EditPage'); const { core } = await testing(), { provideHttpClient } = await import('@angular/common/http'), http = await server({ hold: true }), questions = [], answers = { leaving: true };
  const place = text => core.Component({ selector: 'test-place', template: `<p class="place">${text}</p>` })(class {});
  const guard = page => !members(page, 'hasChanges').hasChanges() || (questions.push(page.hasChanges()), answers.leaving);
  const view = await visit([{ path: 'issues/:id', component: place('заявка') }, { path: 'issues', component: place('список') }, { path: 'issues/:id/edit', component: solution.EditPage, canDeactivate: [guard] }], '/issues/ISS-003', { providers: [provideHttpClient(), ...http.providers] });
  const settle = async (ms = 5) => { await tick(ms); await view.stable(); }, writes = () => http.requests.filter(request => request.method === 'PATCH'), loads = () => http.requests.filter(request => request.method === 'GET' && request.path.startsWith('/api/issues/'));
  const write = () => writes().at(-1) ?? (() => { throw new Error('PATCH не отправлен.'); })();
  Object.assign(view, { http, settle, writes, write, loads, questions, answers, errors: () => [view.text('#title-error'), view.text('#description-error')], submit: () => view.click('button[type=submit]'), async reply(action = request => request.answer({ status: 200, body: { ...TARGET, ...request.body } })) { action(write()); await settle(); } });
  await view.go('/issues/ISS-003/edit');
  if (!loads().length) throw new Error('Заявка с сервера не запрошена.');
  if (load) { loads().at(-1).answer({ status: 200, body: TARGET }); await settle(); }
  return view;
}
/** The tracker from stage 3 on. `typed` fills the form, `checked` answers the question about the title. */
export async function stage3(solution, url, { clear = true, ...options } = {}) {
  need(solution, 'App', 'appConfig'); if (clear) localStorage.clear();
  const view = await tracker(solution, url, options);
  return Object.assign(view, {
    submit: () => view.click('main button[type=submit]'), focused: () => document.activeElement?.id ?? '', errors: () => [view.text('#title-error'), view.text('#description-error')],
    async typed({ title, description, priority }) { if (title !== undefined) await view.type('#title', title); if (priority) await view.type('#priority', priority); if (description !== undefined) await view.type('#description', description); },
    async checked() { await tick(330); await view.answer('/api/titles'); },
    summaries: () => view.http.log().filter(line => line === 'GET /api/summary').length,
  });
}
const SHORT = 'Не меньше 3 символов.', TAKEN = 'Заявка с таким названием уже есть.', DETAILS = 'Для высокой срочности опишите последствия: не меньше 20 символов.';

export const week11 = {
  'w11-01-ex1': component({
    start: async solution => {
      need(solution, 'IssueForm'); const view = await render(solution.IssueForm);
      same(view.texts('#priority option'), ['Низкая', 'Средняя', 'Высокая'], 'Варианты срочности берутся из PRIORITIES.');
      same([fields(view), view.find('#another').checked, view.text('.count'), view.all('.unsaved').length], [EMPTY, false, '0 из 2000', 0], 'Начальные значения: пустые строки, срочность «Средняя», флажок снят. Менять ещё нечего, предупреждения нет.');
    },
    emit: async solution => {
      const view = await render(solution.IssueForm), saved = emitted(view, 'saved');
      await view.type('#title', '  Не открывается письмо '); await view.type('#description', 'Ошибка.\n'); await view.type('#priority', 'HIGH');
      same([view.text('.count'), view.all('.unsaved').length], ['8 из 2000', 1], 'Счётчик следит за набором, предупреждение появилось.');
      await view.click('button[type=submit]');
      same(saved, [{ title: 'Не открывается письмо', description: 'Ошибка.\n', priority: 'HIGH' }], 'saved отдаёт данные для сервера: три поля, у названия нет пробелов по краям, описание не тронуто.');
    },
    after: async solution => {
      const view = await render(solution.IssueForm), saved = emitted(view, 'saved');
      await view.type('#title', 'Первая'); await view.type('#description', 'Текст'); await view.type('#priority', 'LOW'); await view.click('button[type=submit]');
      same([fields(view), view.text('.count'), view.all('.unsaved').length], [EMPTY, '0 из 2000', 0], 'После отправки форма снова начальная, несохранённого нет.');
      await view.type('#title', 'Вторая'); await view.type('#priority', 'HIGH'); await view.type('#another', true); await view.click('button[type=submit]');
      same([fields(view), view.find('#another').checked, view.all('.unsaved').length], [{ ...EMPTY, priority: 'HIGH' }, true, 0], '«Создать ещё одну» оставляет срочность и флажок, остальное очищает.');
      await view.click('button[type=submit]'); same(saved.at(-1), { title: '', description: '', priority: 'HIGH' }, 'После очистки в форме строки, а не null: nonNullable.');
    },
    clear: async solution => {
      const view = await render(solution.IssueForm), saved = emitted(view, 'saved');
      await view.type('#title', 'Черновик'); await view.type('#priority', 'HIGH'); await view.type('#another', true); await view.click('.clear');
      same([fields(view), view.find('#another').checked, view.all('.unsaved').length, saved.length], [EMPTY, false, 0, 0], '«Очистить» возвращает начальные значения и ничего не отправляет.');
    },
    fill: async solution => {
      const view = await render(solution.IssueForm); members(view.component, 'fill');
      await view.type('#description', 'Моё'); view.component.fill({ title: 'Из кода', priority: 'LOW' }); await view.stable();
      same(fields(view), { title: 'Из кода', description: 'Моё', priority: 'LOW' }, 'fill меняет только переданные поля.');
      const other = await render(solution.IssueForm); other.component.fill({ description: 'Заполнил код' }); await other.stable();
      same([other.text('.count'), other.all('.unsaved').length], ['12 из 2000', 0], 'Поле заполнил код, а не человек: предупреждать не о чем, но счётчик обязан это заметить. Значение формы — не signal, нужен toSignal(valueChanges).');
    },
  }, 'issue-form.ts'),
  'w11-02-ex1': component({
    rules: async solution => {
      need(solution, 'trimmedLength', 'highNeedsDetails');
      const rule = solution.trimmedLength(3, 5), check = value => rule({ value });
      same(['', '  ab  ', ' abc ', 'abcde', 'abcdef', '  abcde  '].map(check), [{ short: { min: 3 } }, { short: { min: 3 } }, null, null, { long: { max: 5 } }, null], 'Считаем символы без пробелов по краям, как сервер. Границы 3 и 5 допустимы.');
      const pair = (priority, description) => solution.highNeedsDetails({ value: { priority, description } });
      same([pair('HIGH', 'коротко'), pair('HIGH', ' '.repeat(30)), pair('HIGH', 'х'.repeat(20)), pair('LOW', ''), pair('MEDIUM', 'коротко')], [{ details: true }, { details: true }, null, null, null], 'Правило касается только высокой срочности. Пробелы — не описание.');
    },
    free: async solution => {
      need(solution, 'titleFree');
      const asked = [], { Observable, of, throwError } = await import('rxjs'), answers = { 'Занято': of(true), 'Сбой': throwError(() => new Error('нет связи')) };
      const rule = solution.titleFree({ isTaken: title => { asked.push(title); return answers[title] ?? of(false); } }, 20), check = value => outcome(rule({ value }));
      const first = check(' Занято '); same([rule({ value: 'х' }) instanceof Observable, asked], [true, []], 'Запрос уходит после паузы, а не на каждую букву.');
      same([await first, await check('Свободно'), await check('Сбой')], [{ value: { taken: true } }, { value: null }, { value: null }], 'Занято — ошибка taken. Свободно или не удалось узнать — null.');
      same(asked, ['Занято', 'Свободно', 'Сбой'], 'Сервер сравнивает название без пробелов по краям, спрашиваем о таком же.');
    },
    quiet: async solution => {
      const view = await withServer(solution);
      same([view.errors(), view.all('[aria-invalid=true]').length], [['', ''], 0], 'Форма только открылась: ошибки есть в модели, но показывать их рано.');
      await view.type('#title', 'аб'); same(view.errors(), ['', ''], 'Человек ещё печатает.');
      await view.leave('#title'); same([view.errors(), view.find('#title').getAttribute('aria-invalid'), view.find('#title').getAttribute('aria-describedby')], [[SHORT, ''], 'true', 'title-error'], 'Вышел из поля — ошибка видна и связана с полем.');
      await view.type('#title', 'аба'); same([view.errors(), view.all('[aria-invalid=true]').length], [['', ''], 0], 'Исправил — ошибка исчезла сразу, не дожидаясь нового нажатия.');
    },
    stop: async solution => {
      const view = await withServer(solution), saved = emitted(view, 'saved');
      await view.submit(); await view.settle(); same([view.errors(), saved.length, view.focused()], [[SHORT, ''], 0, 'title'], 'Пустая форма не уходит: ошибка видна, фокус на названии.');
      await view.type('#title', 'Не работает поиск'); await view.type('#priority', 'HIGH'); await view.type('#description', 'Совсем'); await tick(320); await view.reply();
      await view.submit(); await view.settle(); same([view.errors(), saved.length, view.focused()], [['', DETAILS], 0, 'description'], 'Высокая срочность без описания: ошибка под описанием, фокус там же.');
      same(view.find('#description').value, 'Совсем', 'Набранное остаётся: его нужно исправить, а не набрать заново.');
      await view.type('#priority', 'LOW'); same(view.errors(), ['', ''], 'Срочность сменили — правило больше не нарушено.');
    },
    asks: async solution => {
      const view = await withServer(solution); await view.type('#title', 'аб'); await tick(330); same(view.http.log(), [], 'Название короче трёх символов: спрашивать сервер рано.');
      for (const text of ['Фил', 'Фильтр', 'фильтр забывает выбор']) { await view.type('#title', text); await tick(60); }
      same([view.http.log(), view.all('.checking').length], [[], 1], 'Человек печатает: запросов нет, но видно, что проверка впереди.');
      await tick(280); await view.stable(); same(view.http.log(), ['GET /api/titles?title=фильтр забывает выбор'], 'После паузы уходит один запрос с последним текстом.');
      await view.reply(); await view.leave('#title'); same([view.errors(), view.all('.checking').length], [[TAKEN, ''], 0], 'Название занято.');
    },
    waits: async solution => {
      const view = await withServer(solution), saved = emitted(view, 'saved'); await view.type('#title', ' Новая заявка '); await view.submit(); await view.submit(); await view.settle();
      same(saved.length, 0, 'Название ещё проверяется. form.invalid сейчас false, но и VALID тоже нет: дождитесь итога.');
      await tick(320); await view.reply(); same(saved, [{ title: 'Новая заявка', description: '', priority: 'MEDIUM' }], 'Проверка закончилась: заявка уходит сама и один раз, хотя нажали дважды.');
      const other = await withServer(solution), none = emitted(other, 'saved'); await other.type('#title', 'Фильтр забывает выбор'); await other.submit(); await tick(320); await other.reply();
      same([none.length, other.errors(), other.focused()], [0, [TAKEN, ''], 'title'], 'Название занято: форма не ушла, фокус на поле.');
      await other.type('#title', 'Фильтр забывает порядок'); await tick(320); await other.reply(); await other.submit(); await other.settle(); same(none.length, 1, 'После исправления форма отправляется.');
    },
    unsure: async solution => {
      const view = await withServer(solution), saved = emitted(view, 'saved'); await view.type('#title', 'Новая заявка'); await tick(320); await view.reply(request => request.fail(500));
      await view.submit(); await view.settle(); same([saved.length, view.errors()], [1, ['', '']], 'Проверить название не удалось. Это не ошибка человека: при сохранении решит сервер.');
    },
  }, 'issue-form.ts', ['rules.ts', 'issue-form.ts']),
  'w11-03-ex1': component({
    failure: async solution => {
      need(solution, 'failureOf'); const { HttpErrorResponse } = await import('@angular/common/http');
      const of = (status, error = null) => solution.failureOf(new HttpErrorResponse({ status, error }));
      same([of(400, { message: 'Проверьте поля.' }), of(403, { message: 'Недостаточно прав.' }), of(409), of(499)], [{ kind: 'refused', text: 'Проверьте поля.' }, { kind: 'refused', text: 'Недостаточно прав.' }, { kind: 'refused', text: 'Сервер ответил ошибкой 409.' }, { kind: 'refused', text: 'Сервер ответил ошибкой 499.' }], 'Статус 400–499: сервер отказал, текст берём из explain.');
      same([of(0), of(500, { message: 'Ошибка сервера.' }), of(502, '<html>'), of(504), solution.failureOf(new Error('не HTTP'))], Array(5).fill({ kind: 'unknown' }), 'Нет связи, 500, ответ прокси: никто не знает, успел ли сервер создать заявку.');
    },
    saving: async solution => {
      const view = await creating(solution); same([locked(view), view.all('.saving').length], [[false, false, false, false], 0], 'До отправки всё доступно.');
      await view.type('#description', 'Подробности'); await view.submit(); await view.settle();
      same(view.posts().map(({ url, body }) => [url, body]), [['/api/issues', { title: 'Новая заявка', description: 'Подробности', priority: 'MEDIUM' }]], 'Ушёл один POST с данными формы.');
      same([locked(view), view.all('.saving').length, view.find('#description').value], [[true, true, true, true], 1, 'Подробности'], 'Пока заявка создаётся, поля и кнопка выключены, видно ожидание, набранное на экране.');
    },
    once: async solution => {
      let open = () => {}; const view = await creating(solution, { guard: () => new Promise(done => { open = () => done(true); }) }), button = view.find('button[type=submit]');
      button.click(); button.click(); await view.settle(); same(view.posts().length, 1, 'Два нажатия подряд, раньше перерисовки: кнопка ещё не выключилась, а запись уже одна.');
      await view.submit(); view.posts()[0].answer(); await tick(5); view.fixture.detectChanges(); button.click(); await tick(5);
      same(view.posts().length, 1, 'Заявка создана, следующая страница ещё открывается. Форма на экране, но третьей записи быть не должно.'); open(); await view.settle();
    },
    opens: async solution => {
      const view = await creating(solution); await view.submit(); await view.reply(request => request.answer({ status: 201, body: { id: 'ISS-777', title: 'Новая заявка' } }));
      same([view.url(), view.text('.place')], ['/issues/ISS-777', 'заявка'], 'Номер назначил сервер: берите его из ответа.');
      await view.back(); same(view.url(), '/issues', '«Назад» ведёт в список, а не в форму уже созданной заявки. Пригодится replaceUrl.');
    },
    refused: async solution => {
      const view = await creating(solution); await view.type('#description', 'Подробности'); await view.submit(); await view.reply(request => request.fail(403, 'Недостаточно прав.'));
      same([view.texts('.failed'), view.all('.unknown').length, view.all('.saving').length, view.url()], [['Недостаточно прав.'], 0, 0, '/issues/new'], 'Сервер отказал: видна причина, ожидание закончилось, мы на той же странице.');
      same([locked(view), view.find('#title').value, view.find('#description').value], [[false, false, false, false], 'Новая заявка', 'Подробности'], 'Поля снова доступны, набранное на месте.');
      await view.submit(); await view.settle(); same([view.all('.failed').length, view.posts().length], [0, 2], 'Новая попытка: прежнее сообщение исчезает сразу, а не после ответа.');
      await view.reply(); ok(view.url().startsWith('/issues/ISS-'), 'После отказа вторая попытка должна дойти до страницы заявки.');
    },
    unknown: async solution => {
      const view = await creating(solution, { title: 'Не найти & потерять' }); await view.submit(); await view.reply(request => request.offline()); await tick(60);
      same([view.posts().length, view.all('.unknown').length, view.all('.failed').length, locked(view)], [1, 1, 0, [false, false, false, false]], 'Связь оборвалась. Повторить запись решает человек, а не страница: первая могла выполниться.');
      const link = view.find('.unknown a'); same([decodeURIComponent(link.getAttribute('href')), link.getAttribute('target')], ['/issues?q=Не найти & потерять', '_blank'], 'Ссылка ищет заявку по названию и открывается рядом: набранное в форме не пропадёт.');
    },
    leaves: async solution => {
      const view = await creating(solution); await view.submit(); await view.settle(); await view.go('/issues'); same(view.post().state, 'pending', 'Человек ушёл, но заявку он отправил: запрос не отменяем.');
      await view.reply(); same([view.url(), view.text('.place')], ['/issues', 'список'], 'Ответ пришёл после ухода. Человек уже занят другим, переносить его нельзя.');
    },
  }, 'create-page.ts', ['failure.ts', 'create-page.ts']),
  'w11-04-ex1': component({
    parse: async solution => {
      need(solution, 'fieldErrorsOf'); const { HttpErrorResponse } = await import('@angular/common/http');
      const of = (error, status = 400) => solution.fieldErrorsOf(new HttpErrorResponse({ status, error }));
      same(of({ message: 'Проверьте поля.', fieldErrors: { title: ['Занято.', 'Коротко.'], priority: ['Нет такой.'] } }), { title: ['Занято.', 'Коротко.'], priority: ['Нет такой.'] }, 'Обычный отказ по договору.');
      same(['<html>', null, [], { message: 'нет' }, { fieldErrors: null }, { fieldErrors: 'title' }, { fieldErrors: {} }].map(body => of(body, 500)).concat(solution.fieldErrorsOf(new Error('не HTTP'))), Array(8).fill({}), 'Страница прокси, пустое тело, чужая форма: ошибок полей нет, исключения тоже нет.');
      same(of({ fieldErrors: { title: 'Занято', description: [5, 'Длинно.'], priority: [], status: null } }), { description: ['Длинно.'] }, 'Берём только строки из массивов. Поле без текстов не нужно.');
    },
    field: async solution => {
      const view = await creating(solution); await view.type('#description', 'Подробности'); await view.submit(); await view.reply(request => request.fail(400, 'Проверьте поля.', { title: [TAKEN] })); await view.settle(30);
      same([view.errors(), view.find('#title').getAttribute('aria-invalid'), view.all('.failed, .unknown, .saving').length], [[TAKEN, ''], 'true', 0], 'Ошибка стоит у своего поля. Общее сообщение тут лишнее.');
      same([view.find('#title').value, view.find('#description').value], ['Новая заявка', 'Подробности'], 'Набранное на месте.');
      same(view.focused(), 'title', 'Фокус на поле с ошибкой. Пока fieldset выключен, фокус поле не примет: дождитесь перерисовки.');
    },
    fixes: async solution => {
      const view = await creating(solution); await view.submit(); await view.reply(request => request.fail(400, 'Проверьте поля.', { title: [TAKEN] }));
      await view.type('#description', 'Другое поле'); same(view.errors(), [TAKEN, ''], 'Изменили описание. Название по-прежнему занято.');
      await view.submit(); await view.settle(); same([view.posts().length, view.errors()], [1, [TAKEN, '']], 'Название не исправлено: сервер откажет снова, второй POST не нужен.');
      await view.type('#title', 'Другое название'); same(view.errors(), ['', ''], 'Название изменили — прежний отказ больше ни о чём не говорит.');
      await tick(320); view.http.last().answer(); await view.settle(); await view.submit(); await view.reply(); ok(view.url().startsWith('/issues/ISS-'), 'После исправления заявка создаётся.');
    },
    both: async solution => {
      const view = await creating(solution), LONG = 'Не более 2000 символов.'; await view.submit(); await view.reply(request => request.fail(400, 'Проверьте поля.', { description: [LONG], title: [TAKEN] })); await view.settle(30);
      same([view.errors(), view.focused(), view.all('.failed').length], [[TAKEN, LONG], 'title', 0], 'Две ошибки — каждая у своего поля, фокус на первом сверху.');
    },
    homeless: async solution => {
      const view = await creating(solution), LIMIT = 'Лимит заявок на сегодня исчерпан.', WRONG = 'Выберите LOW, MEDIUM или HIGH.';
      await view.submit(); await view.reply(request => request.fail(400, 'Проверьте поля.', { title: [TAKEN], quota: [LIMIT] })); same([view.errors(), view.texts('.failed')], [[TAKEN, ''], [LIMIT]], 'Поля quota на форме нет, но человек должен узнать причину.');
      await view.retitle('Другое название'); await view.submit(); await view.reply(request => request.fail(400, 'Проверьте поля.', { priority: [WRONG] }));
      ok(view.text('create-page').includes(WRONG), 'Ошибка поля priority поставлена, но на странице её не видно: у срочности нет места для текста.');
    },
    general: async solution => {
      const view = await creating(solution); await view.submit(); await view.reply(request => request.fail(403, 'Недостаточно прав.')); same([view.texts('.failed'), view.errors()], [['Недостаточно прав.'], ['', '']], 'Ошибок полей нет: текст, как на прошлом занятии.');
      await view.submit(); await view.reply(request => request.answer({ status: 502, body: '<html><h1>502 Bad Gateway</h1></html>' })); same([view.all('.unknown').length, view.all('.failed').length, view.text('create-page').includes('Bad Gateway')], [1, 0, false], 'Вместо JSON пришла страница прокси: итог неизвестен, чужую разметку не показываем.');
      const other = await creating(solution); await other.submit(); await other.settle(); await other.go('/issues'); await other.reply(request => request.fail(400, 'Проверьте поля.', { title: [TAKEN] })); await other.settle(30); same(other.url(), '/issues', 'Отказ пришёл после ухода со страницы: форме уже нечего показывать.');
    },
    again: async solution => {
      const view = await creating(solution); for (const title of ['Первая попытка', 'Вторая попытка']) { await view.retitle(title); await view.submit(); await view.reply(request => request.fail(400, 'Проверьте поля.', { title: [TAKEN] })); }
      same([view.posts().map(({ body }) => body.title), view.errors()], [['Первая попытка', 'Вторая попытка'], [TAKEN, '']], 'Сервер отказал второй раз теми же словами: ошибка снова видна.');
    },
  }, 'create-page.ts', ['field-errors.ts', 'issue-form.ts', 'create-page.ts']),
  'w11-05-ex1': component({
    changes: async solution => {
      need(solution, 'changesOf'); const before = { title: 'Название', description: 'Текст', priority: 'LOW' }, of = change => solution.changesOf(before, { ...before, ...change });
      same([of({}), of({ title: ' Название ' }), of({ title: ' Другое ' }), of({ description: '' }), of({ description: 'Текст ' }), of({ priority: 'HIGH', title: 'Новое' })], [{}, {}, { title: 'Другое' }, { description: '' }, { description: 'Текст ' }, { title: 'Новое', priority: 'HIGH' }], 'Только отличия. Пробелы по краям названия — не отличие, стёртое описание — отличие.');
      same(before, { title: 'Название', description: 'Текст', priority: 'LOW' }, 'Исходную заявку менять нельзя.');
    },
    loads: async solution => {
      const view = await editing(solution, { load: false }); same([view.http.log(), view.all('.loading').length, view.all('#title').length], [['GET /api/issues/ISS-003'], 1, 0], 'Пока заявки нет, показывать форму рано: ответ затрёт то, что человек успеет набрать.');
      view.loads()[0].answer({ status: 200, body: TARGET }); await view.settle(); same([fields(view), view.all('.loading').length, view.errors()], [{ title: 'Фильтр забывает выбор', description: 'Описание.', priority: 'MEDIUM' }, 0, ['', '']], 'Значения заявки в полях, ошибок нет.');
      await tick(320); same(view.http.log().length, 1, 'Название ещё не меняли, проверять его незачем.');
      const lost = await editing(solution, { load: false }); lost.loads()[0].fail(404, 'Заявка не найдена.'); await lost.settle(); same([lost.texts('.failed'), lost.all('#title, .loading').length], [['Заявка не найдена.'], 0], 'Такой заявки нет: видна причина, пустой формы нет.');
    },
    patch: async solution => {
      const view = await editing(solution); await view.type('#description', ''); await view.type('#priority', 'LOW'); await view.submit(); await view.settle();
      same(view.writes().map(({ url, body }) => [url, body]), [['/api/issues/ISS-003', { description: '', priority: 'LOW' }]], 'В PATCH только отличия. Лишнее поле перезапишет правку коллеги.');
      same([locked(view), view.all('.saving').length], [[true, true, true, true], 1], 'Идёт запись: поля и кнопка выключены.');
      await view.reply(); same([view.url(), view.questions.length], ['/issues/ISS-003', 0], 'Сохранено: страница заявки, без вопроса о несохранённом.');
      await view.back(); same(view.url(), '/issues/ISS-003', '«Назад» не возвращает в форму.');
    },
    nothing: async solution => {
      const view = await editing(solution); await view.submit(); await view.settle(); same([view.writes().length, view.all('.unchanged').length], [0, 1], 'Менять нечего: запроса нет, человеку это сказано.');
      await view.type('#description', 'Другое'); same(view.all('.unchanged').length, 0, 'Человек уже печатает, а страница говорит «изменений нет».'); await view.type('#description', 'Описание.'); await view.submit(); await view.settle(); same(view.writes().length, 0, 'Дописали и стёрли: сохранять по-прежнему нечего.');
      await view.type('#description', 'Другое'); await view.submit(); await view.settle(); same([view.writes().length, view.all('.unchanged').length], [1, 0], 'Появились изменения: запрос ушёл, сообщение исчезло.');
    },
    asks: async solution => {
      const view = await editing(solution); await view.type('#title', 'Фильтр'); await view.type('#title', 'Фильтр забывает выбор'); await view.go('/issues'); same([view.url(), view.questions.length], ['/issues', 0], 'Вернули прежний текст: dirty остался, а терять нечего. Вопроса быть не должно.');
      const other = await editing(solution); other.answers.leaving = false; await other.type('#description', 'Важная правка'); await other.go('/issues');
      same([other.url(), other.questions.length, other.find('#description').value], ['/issues/ISS-003/edit', 1, 'Важная правка'], 'Есть несохранённое, человек решил остаться: набранное на месте.');
      other.answers.leaving = true; await other.go('/issues'); same(other.url(), '/issues', 'Человек согласился уйти.');
    },
    tab: async solution => {
      const close = () => { const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented; };
      const view = await editing(solution); const calm = close(); await view.type('#description', 'Важная правка'); const worried = close(); await view.submit(); await view.settle(); await view.reply(); const after = close();
      same([calm, worried, after], [false, true, false], 'Закрытие вкладки: без изменений не мешаем, с изменениями браузер переспрашивает, после ухода со страницы слушателя нет.');
    },
    own: async solution => {
      const view = await editing(solution); await view.type('#title', 'ФИЛЬТР забывает выбор'); await tick(320); same(view.http.last().query, { title: 'ФИЛЬТР забывает выбор', except: 'ISS-003' }, 'Проверяем новое название, но своё занятым не считаем.');
      view.http.last().answer(); await view.settle(); await view.submit(); await view.settle(); same(view.writes().map(({ body }) => body), [{ title: 'ФИЛЬТР забывает выбор' }], 'Сменили только регистр букв: это отличие, и сервер его примет.');
    },
    refused: async solution => {
      const view = await editing(solution); await view.type('#description', 'Подробности'); await view.submit(); await view.reply(request => request.fail(400, 'Проверьте поля.', { description: ['Не более 2000 символов.'] })); await view.settle(20);
      same([view.errors(), view.find('#description').value, view.all('.failed, .saving').length, locked(view)], [['', 'Не более 2000 символов.'], 'Подробности', 0, [false, false, false, false]], 'Отказ у поля, набранное на месте.');
      view.answers.leaving = false; await view.go('/issues'); same(view.questions.length, 1, 'Сохранить не удалось — изменения снова несохранённые.');
      await view.type('#description', 'Другие подробности'); await view.submit(); await view.reply(request => request.offline()); same([view.all('.failed').length, view.writes().length], [1, 2], 'Связь оборвалась: человек видит сообщение, сама страница запрос не повторяет.');
      await view.submit(); await view.settle(); same([view.all('.failed').length, view.writes().length], [0, 3], 'Повтор по кнопке: прежнее сообщение исчезло.');
    },
    switches: async solution => {
      const view = await editing(solution, { load: false }); await view.go('/issues/ISS-004/edit'); const [first, second] = view.loads(); same([first.url, second?.url], ['/api/issues/ISS-003', '/api/issues/ISS-004'], 'Сменился номер в адресе — нужна другая заявка. Компонент при этом тот же самый.');
      second.answer({ status: 200, body: { ...TARGET, id: 'ISS-004', title: 'Долго открывается отчёт' } }); await view.settle(); first.answer({ status: 200, body: TARGET }); await view.settle(); same(view.find('#title').value, 'Долго открывается отчёт', 'Ответ про прежнюю заявку опоздал и не должен попасть в форму.');
      await view.go('/issues/ISS-005/edit'); view.loads().at(-1).answer({ status: 200, body: { ...TARGET, id: 'ISS-005', title: 'Опечатка в письме' } }); await view.settle(); await view.type('#priority', 'LOW'); await view.submit(); await view.settle();
      same([view.write().url, view.write().body], ['/api/issues/ISS-005', { priority: 'LOW' }], 'Сохраняем ту заявку, которая в форме, и сравниваем с ней же.');
    },
  }, 'edit-page.ts', ['changes.ts', 'issue-form.ts', 'edit-page.ts']),
  'w11-workshop-ex1': component({
    ...week09['w9-workshop-ex1'].checks,
    links: async solution => {
      const view = await stage3(solution, '/issues?status=DONE&page=2'); await view.answer('/api/issues');
      same(view.hrefs('.new'), ['/issues/new?status=DONE&page=2'], 'Ссылка .new хранит отбор: после формы человек вернётся в тот же список.');
      await view.click('.new'); same([document.title, fields(view), view.text('button[type=submit]'), view.all('.loading').length], ['Новая заявка', EMPTY, 'Создать', 0], '/issues/new — форма новой заявки. Если открылась «Заявка new», поменяйте порядок маршрутов.');
      const other = await stage3(solution, '/issues/ISS-004?q=отчёт'); await other.answer('/api/issues/ISS-004'); same(other.hrefs('.edit'), ['/issues/ISS-004/edit?q=отчёт'], 'Ссылка .edit на странице заявки.');
      await other.click('.edit'); await other.answer('/api/issues/ISS-004'); same([document.title, other.find('#title').value, other.text('button[type=submit]')], ['Правка заявки ISS-004', 'Долго открывается годовой отчёт', 'Сохранить'], 'Та же форма с полями заявки.');
    },
    create: async solution => {
      const view = await stage3(solution, '/issues?status=OPEN'); await view.answer('/api/issues'); await view.answer('/api/summary'); await view.click('.new');
      await view.typed({ title: ' Не печатает принтер ', description: 'Второй этаж.' }); await view.submit(); await view.submit(); same(view.writes(), [], 'Название ещё проверяется: заявка ждёт.');
      await view.checked(); same(view.writes(), [['POST', '/api/issues', { title: 'Не печатает принтер', description: 'Второй этаж.', priority: 'MEDIUM' }]], 'Свободно: уходит один POST, хотя нажали дважды.');
      same([locked(view), await view.shown('.saving')], [[true, true, true, true], ['.saving']], 'Пока заявка создаётся, поля и кнопка выключены.');
      await view.answer('/api/issues'); same(view.url(), '/issues/ISS-033?status=OPEN', 'Открыта новая заявка: номер из ответа, отбор на месте.');
      same(view.summaries(), 2, 'Открытых стало больше: счётчик в рамке спрашивают заново.'); await view.back(); same(view.url(), '/issues?status=OPEN', '«Назад» ведёт в список, а не к форме созданной заявки.');
    },
    rules: async solution => {
      const view = await stage3(solution, '/issues/new'); same(view.errors(), ['', ''], 'Форма только открылась: ругаться рано.');
      await view.submit(); await view.stable(); ok(view.errors()[0] && !view.errors()[1], 'Пустое название: ошибка в #title-error.'); same([view.focused(), view.http.log().filter(line => !line.includes('summary'))], ['title', []], 'Фокус на названии, на сервер ничего не ушло.');
      await view.typed({ title: 'фильтр забывает выбор' }); await view.checked(); ok(view.errors()[0] && view.find('#title').getAttribute('aria-invalid') === 'true', 'Название занято: видно под полем.');
      await view.typed({ title: 'Фильтр забывает порядок', priority: 'HIGH', description: 'Коротко' }); await view.checked(); await view.submit(); await view.stable(); ok(!view.errors()[0] && view.errors()[1], 'Высокий приоритет без описания: ошибка в #description-error.'); same([view.focused(), view.writes()], ['description', []], 'Форма с ошибкой не уходит.');
    },
    refused: async solution => {
      const view = await stage3(solution, '/issues/new'), LIMIT = 'Лимит заявок на сегодня исчерпан.'; await view.typed({ title: 'Новая заявка', description: 'Подробности' }); await view.checked(); await view.submit();
      await view.fail('/api/issues', 400, 'Проверьте поля.', { title: [TAKEN], quota: [LIMIT] }); await tick(20); await view.stable();
      same([view.errors(), view.texts('.problem').map(text => text.includes(LIMIT)), view.focused()], [[TAKEN, ''], [true], 'title'], 'Ошибка поля — у поля, остальное — в .problem, фокус на поле.');
      same([fields(view), locked(view)], [{ title: 'Новая заявка', description: 'Подробности', priority: 'MEDIUM' }, [false, false, false, false]], 'Набранное на месте, поля доступны.');
      await view.typed({ title: 'Другая заявка' }); await view.checked(); await view.submit(); same([await view.shown('.problem'), view.writes().length], [[], 2], 'Исправили и отправили: прежнее сообщение исчезло.');
      await view.fail('/api/issues', 403, 'Недостаточно прав.'); ok(view.text('.problem').includes('Недостаточно прав.'), 'Отказ без ошибок полей: причина в .problem.');
    },
    unknown: async solution => {
      const view = await stage3(solution, '/issues/new'); await view.typed({ title: 'Ответ потерян' }); await view.checked(); await view.submit(); await view.offline('/api/issues'); await tick(30);
      same([await view.shown('.unknown', '.problem'), view.hrefs('.unknown a'), view.writes().length, view.find('#title').value], [['.unknown'], ['/issues?q=Ответ потерян'], 1, 'Ответ потерян'], 'Создана ли заявка, неизвестно: ссылка на поиск, запись не повторяется, текст на месте.');
      const other = await stage3(solution, '/issues/ISS-003/edit'); await other.answer('/api/issues/ISS-003'); await other.typed({ description: 'Другое описание' }); await other.submit(); await other.fail('/api/issues/ISS-003', 500, 'Сбой.');
      same([await other.shown('.unknown', '.problem'), other.find('#description').value], [['.unknown'], 'Другое описание'], 'Правка и 500: итог тоже неизвестен.');
    },
    edit: async solution => {
      const path = '/api/issues/ISS-003', view = await stage3(solution, '/issues/ISS-003/edit'); same(await view.shown('.loading', 'form'), ['.loading'], 'Пока заявки нет, формы тоже нет.');
      await view.fail(path, 503, 'Сервер перегружен.'); same(await view.shown('.failed', '.loading', 'form'), ['.failed'], 'Загрузить не удалось.'); await view.click('.failed .retry'); await view.answer(path); same(view.find('#title').value, 'Фильтр забывает выбор', '«Повторить» загружает заявку.');
      await view.submit(); same([await view.shown('.unchanged'), view.writes()], [['.unchanged'], []], 'Менять нечего: запроса нет.');
      await view.typed({ description: '', priority: 'LOW' }); await view.submit(); same([view.writes(), await view.shown('.unchanged')], [[['PATCH', path, { description: '', priority: 'LOW' }]], []], 'В PATCH только отличия.');
      await view.answer(path); same([view.url(), view.questions.length], ['/issues/ISS-003', 0], 'Сохранено: страница заявки, без вопроса.');
      const lost = await stage3(solution, '/issues/ISS-404/edit'); await lost.answer('/api/issues/ISS-404'); same([await lost.shown('form', '.failed'), lost.text('main').includes('ISS-404 не найдена')], [[], true], 'Такой заявки нет.');
    },
    leave: async solution => {
      const path = '/api/issues/ISS-003', view = await stage3(solution, '/issues'); await view.answer('/api/issues'); await view.go('/issues/ISS-003'); await view.answer(path); await view.click('.edit'); await view.answer(path);
      const close = () => { const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented; };
      const calm = close(); await view.typed({ description: 'Важная правка' }); same([calm, close()], [false, true], 'Закрытие вкладки: браузер переспрашивает, только если есть несохранённое.');
      view.leaving = false; await view.back(); same([view.url(), view.questions.length, view.find('#description').value], ['/issues/ISS-003/edit', 1, 'Важная правка'], '«Назад» с несохранённой правкой: вопрос, и человек остался с текстом.');
      view.leaving = true; await view.back(); same(view.url(), '/issues/ISS-003', 'Снова «Назад», теперь с согласием. Страница пропущена? Router испортил историю, когда отменял первый переход: canceledNavigationResolution.');
    },
    draft: async solution => {
      const text = { title: 'Черновик', description: 'Половина мысли', priority: 'LOW' }, again = () => stage3(solution, '/issues/new', { clear: false });
      let view = await stage3(solution, '/issues/new'); same(await view.shown('.draft'), [], 'Черновика ещё нет.'); await view.typed(text); await view.go('/issues'); same([view.url(), view.questions.length], ['/issues', 0], 'Текст новой заявки сохранён, уйти можно без вопроса.');
      view = await again(); same([fields(view), await view.shown('.draft')], [text, ['.draft']], 'Приложение открыли заново: поля заполнены, человек видит, что это черновик.');
      await view.click('.draft button'); same([fields(view), await view.shown('.draft')], [EMPTY, []], '«Начать заново» очищает форму.'); view = await again(); same([fields(view), await view.shown('.draft')], [EMPTY, []], 'И черновик тоже.');
      await view.typed(text); await view.checked(); await view.submit(); await view.go('/issues'); await view.fail('/api/issues', 500, 'Сбой.'); view = await again(); same(fields(view), text, 'Человек ушёл, а заявка не создалась. Текст ждёт его в черновике.');
      await view.checked(); await view.submit(); await view.answer('/api/issues'); view = await again(); same([fields(view), await view.shown('.draft')], [EMPTY, []], 'Заявка создана: черновик больше не нужен.');
      for (const broken of ['{не JSON', 'null', '{"title":5}', '{"title":"А","description":"Б","priority":"СРОЧНО"}']) { localStorage.setItem('issue-draft', broken); view = await again(); same([fields(view), await view.shown('.draft')], [EMPTY, []], `В хранилище лежит ${broken}: это не черновик.`); }
      localStorage.clear(); view = await again(); await view.typed(text); view = await stage3(solution, '/issues/ISS-003/edit', { clear: false }); await view.answer('/api/issues/ISS-003'); same([view.find('#title').value, await view.shown('.draft')], ['Фильтр забывает выбор', []], 'Черновик новой заявки не относится к правке.');
      await view.typed({ description: 'Правка' }); view = await again(); same(fields(view), text, 'Правка другой заявки не трогает черновик.');
    },
  }, 'src/app/app.config.ts', ['app.config.ts', 'app.routes.ts', 'issue.service.ts', 'issues-list.html', 'issue-detail.ts', 'issue-detail.html', 'models.ts'].map(file => `src/app/${file}`), {
    library: ['src/app/app.ts'], startFrom: 'w9-workshop-ex1', creates: ['issue-editor.ts', 'issue-editor.html', 'issue-form.ts', 'issue-form.html', 'rules.ts', 'texts.ts', 'changes.ts', 'failure.ts', 'field-errors.ts', 'guards.ts', 'questions.ts', 'drafts.ts', 'changes.spec.ts', 'issue-editor.spec.ts'].map(file => `src/app/${file}`),
  }),
};
