import { need, ok, same, tick } from './define.mjs';
import { component, emitted, members, render } from './render.mjs';
import { outcome } from './rx.mjs';
import { server } from './server.mjs';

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
const SHORT = 'Не меньше 3 символов.', TAKEN = 'Заявка с таким названием уже есть.', DETAILS = 'Для высокой важности опишите последствия: не меньше 20 символов.';

export const week11 = {
  'w11-01-ex1': component({
    start: async solution => {
      need(solution, 'IssueForm'); const view = await render(solution.IssueForm);
      same(view.texts('#priority option'), ['Низкая', 'Обычная', 'Высокая'], 'Варианты важности берутся из PRIORITIES.');
      same([fields(view), view.find('#another').checked, view.text('.count'), view.all('.unsaved').length], [EMPTY, false, '0 из 2000', 0], 'Начальные значения: пустые строки, важность «Обычная», флажок снят. Менять ещё нечего, предупреждения нет.');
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
      same([fields(view), view.find('#another').checked, view.all('.unsaved').length], [{ ...EMPTY, priority: 'HIGH' }, true, 0], '«Создать ещё одну» оставляет важность и флажок, остальное очищает.');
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
      same([pair('HIGH', 'коротко'), pair('HIGH', ' '.repeat(30)), pair('HIGH', 'х'.repeat(20)), pair('LOW', ''), pair('MEDIUM', 'коротко')], [{ details: true }, { details: true }, null, null, null], 'Правило касается только высокой важности. Пробелы — не описание.');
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
      await view.submit(); await view.settle(); same([view.errors(), saved.length, view.focused()], [['', DETAILS], 0, 'description'], 'Высокая важность без описания: ошибка под описанием, фокус там же.');
      same(view.find('#description').value, 'Совсем', 'Набранное остаётся: его нужно исправить, а не набрать заново.');
      await view.type('#priority', 'LOW'); same(view.errors(), ['', ''], 'Важность сменили — правило больше не нарушено.');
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
};
