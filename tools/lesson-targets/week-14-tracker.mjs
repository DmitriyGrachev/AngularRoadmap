// Week 14: stage 6 of the learner's tracker. Many saved issues are loaded through a queue, answers are checked, the frame looks after focus.
import { assertUiTypes } from '../type-check.mjs';
import { violations } from './axe.mjs';
import { need, ok, quiet, same, tick } from './define.mjs';
import { component } from './render.mjs';
import { ownSpecs, specSuite } from './suites.mjs';
import { startingIssues } from './server.mjs';
import { stage3 } from './week-11.mjs';
import { count, features, items, loads, savedPage, star, stored } from './week-13-tracker.mjs';

const app = file => `src/app/${file}`;
const spec = { depth: 2 };
const LIST = app('saved-issues.ts'), PAGE = app('saved-page.ts');
const path = number => `/api/issues/ISS-${String(number).padStart(3, '0')}`;
const ids = (...numbers) => numbers.map(number => path(number).slice(-7));

/** What each saved line shows now. */
const states = view => view.all('.saved-item').map(item => ['.issue-row', '.waiting', '.loading', '.failed', '.gone'].filter(selector => item.querySelector(selector)).join('+'));
/** Issues that are being asked for at this moment. */
const busy = view => view.http.waiting().filter(entry => /^\/api\/issues\/ISS-/.test(entry.path)).map(entry => entry.path.slice(-7));
const cancelled = view => view.http.requests.filter(entry => entry.state === 'cancelled').map(entry => entry.path.slice(-7));
const line = (view, id) => view.all('.saved-item').find(item => item.textContent.includes(id));
const lost = () => document.activeElement === document.body || document.activeElement === null;
const renamed = () => { const { createdAt, ...issue } = startingIssues()[0]; return { ...issue, created: createdAt, status: 'NEW' }; };
const UNFAMILIAR = 'в незнакомом виде';

const { own, accepts, 'saved-page': before, ...earlier } = Object.fromEntries(Object.entries(features['w13-workshop-ex1'].checks).filter(([name]) => !name.startsWith('catches-')));

export const stage6 = {
  'w14-workshop-ex1': component({
    ...earlier,
    queue: async solution => {
      const view = await savedPage(solution, ids(5, 1, 404, 3, 2)), atMost = () => ok(busy(view).length <= 2, `Одновременно загружаются ${busy(view).length} заявки вместо двух: ${busy(view).join(', ')}.`);
      same([document.title, loads(view), items(view)], ['Избранное', ids(5, 1), ids(5, 1, 404, 3, 2)], 'Пять избранных заявок: запрошены только первые две, а строк сразу пять, в порядке избранного.');
      same(states(view), ['.loading', '.loading', '.waiting', '.waiting', '.waiting'], 'Строка, до которой не дошла очередь, показывает .waiting, а не .loading.');
      await view.answer(path(1)); same([loads(view).slice(2), states(view)], [ids(404), ['.loading', '.issue-row', '.loading', '.waiting', '.waiting']], 'Вторая заявка пришла раньше первой: она уже на экране, а её место в очереди заняла третья.');
      await view.answer(path(404)); atMost(); await view.fail(path(3), 503, 'Сервер перегружен.'); atMost(); await view.answer(path(2)); await view.answer(path(5));
      same([loads(view).length, items(view), states(view)], [5, ids(5, 1, 404, 3, 2), ['.issue-row', '.issue-row', '.gone', '.failed', '.issue-row']], 'Отказ и удалённая заявка тоже освобождают место. Каждую спросили один раз, порядок строк прежний.');
      const none = await savedPage(solution); same([loads(none), await none.shown('.empty', '.saved-item', '.progress', '.result'), none.hrefs('.empty a')], [[], ['.empty'], ['/issues']], 'Избранного нет: только .empty со ссылкой на список, запросов нет.');
    },
    many: async solution => {
      const view = await savedPage(solution, ids(...Array.from({ length: 60 }, (_, index) => index + 1)));
      for (let step = 0; busy(view).length; step++) { ok(busy(view).length <= 2 && step < 60, `Шаг ${step + 1}: одновременно загружаются ${busy(view).join(', ')}.`); await view.answer(`/api/issues/${busy(view).at(-1)}`); }
      same([loads(view).length, states(view).filter(state => state === '.issue-row').length, states(view).filter(state => state === '.gone').length], [60, 32, 28], 'Шестьдесят номеров, на сервере тридцать две заявки: загружены все, каждая один раз.');
    },
    'queue-cancel': async solution => {
      const view = await savedPage(solution, ids(1, 2, 3, 4, 5)); await view.click(star(view, 'ISS-003')); await view.click(star(view, 'ISS-001'));
      same([cancelled(view), busy(view)], [ids(1), ids(2, 4)], 'Убрали третью заявку, которая ещё ждала, и первую, которая загружалась. Запрос первой отменён, третью никто не спросит, место заняла четвёртая.');
      await view.answer(path(2)); await view.answer(path(4)); await view.answer(path(5)); same([loads(view), states(view)], [ids(1, 2, 4, 5), ['.issue-row', '.issue-row', '.issue-row']], 'Остальные загружены как обычно.');
      const left = await savedPage(solution, ids(1, 2, 3, 4)); await left.answer(path(1)); await left.go('/issues'); same([busy(left), loads(left)], [[], ids(1, 2, 3)], 'Со страницы ушли: начатые запросы отменены, новых нет.');
      await left.answer('/api/issues'); await left.go('/saved'); await tick(5); await left.stable(); same([states(left)[0], loads(left).slice(3)], ['.loading', ids(1, 2)], 'Вернулись: очередь начинается заново.');
    },
    'queue-retry': async solution => {
      const view = await savedPage(solution, ids(1, 2, 404, 4)); await view.answer(path(1)); await view.fail(path(2), 503, 'Сервер перегружен.'); await view.answer(path(404)); await view.fail(path(4), 503, 'Сервер перегружен.');
      same([states(view), view.all('.retry').length], [['.issue-row', '.failed', '.gone', '.failed'], 2], 'Две неудачные строки, у каждой .retry.');
      const retry = line(view, 'ISS-002').querySelector('.retry'); retry.focus(); await view.click(retry);
      same([loads(view).slice(4), states(view)[1]], [ids(2), '.loading'], '«Повторить» в строке спрашивает только её.'); ok(!lost(), 'Нажатая кнопка «Повторить» исчезла, и фокус пропал. Отдайте его звёздочке этой строки или заголовку.');
      await view.fail(path(2), 503, 'Сервер перегружен.'); const all = view.find('.retry-all'); ok(all.textContent.includes('2'), 'На кнопке .retry-all видно, сколько заявок она повторит.'); all.focus(); await view.click(all);
      same([loads(view).slice(5), states(view), view.all('.retry-all').length], [ids(2, 4), ['.issue-row', '.loading', '.gone', '.loading'], 0], '.retry-all повторяет все неудачные и только их. Пока они грузятся, кнопки нет.'); ok(!lost(), 'Кнопка .retry-all исчезла вместе с фокусом. Отдайте его заголовку.');
      const crowd = await savedPage(solution, ids(1, 2, 3, 4)); await crowd.fail(path(1), 503, 'Сервер перегружен.'); await crowd.click('.retry');
      same([busy(crowd), states(crowd)[0]], [ids(2, 3), '.waiting'], 'Оба места заняты: повтор ждёт своей очереди, а не идёт третьим.');
      await crowd.answer(path(2)); await crowd.answer(path(3)); same(busy(crowd).toSorted(), ids(1, 4), 'Места освободились: загружаются четвёртая заявка и повтор первой.');
    },
    'queue-tabs': async solution => {
      const view = await savedPage(solution, ids(1, 2)); await view.answer(path(1)); await view.answer(path(2));
      localStorage.setItem('saved-issues', JSON.stringify(ids(4, 1, 2))); window.dispatchEvent(new StorageEvent('storage', { key: 'saved-issues', storageArea: localStorage })); await tick(5); await view.stable();
      same([items(view), states(view), loads(view).slice(2)], [ids(4, 1, 2), ['.loading', '.issue-row', '.issue-row'], ids(4)], 'Заявку отметили в другой вкладке: загружается только она.');
    },
    progress: async solution => {
      const view = await savedPage(solution, ids(1, 2, 3, 4)), bar = () => { const element = view.find('.progress'); return [element.tagName, element.max, element.value]; }, result = view.find('.result');
      same(bar(), ['PROGRESS', 4, 0], '.progress — элемент progress: max — сколько заявок, value — сколько уже ответили.');
      ok(['aria-label', 'aria-labelledby'].some(name => view.find('.progress').getAttribute(name)) || view.find('.progress').labels.length, 'У полосы нет имени: программа чтения с экрана скажет «0 процентов», но не чего. Нужен aria-label или label.');
      same([result.getAttribute('role'), view.text('.result')], ['status', 'Загружаем заявки…'], 'О загрузке сообщает .result с role="status".');
      await view.answer(path(1)); await view.fail(path(2), 503, 'Сервер перегружен.'); same([bar(), view.text('.result')], [['PROGRESS', 4, 2], 'Загружаем заявки…'], 'Отказ — тоже ответ. Текст .result во время загрузки не меняется: иначе программа чтения с экрана произнесёт его двести раз.');
      await view.answer(path(3)); await view.fail(path(4), 503, 'Сервер перегружен.'); same([view.text('.result'), view.all('.progress').length], ['Не загрузились заявки: 2', 0], 'Ответили все: итог словами, полосы больше нет.');
      await view.click('.retry-all'); await view.answer(path(2)); await view.answer(path(4)); same(view.text('.result'), 'Все заявки загружены', 'Повтор удался.');
      ok(view.find('.result') === result, 'Элемент .result всё время один и тот же: новый могут не объявить.');
    },
    shape: quiet(async solution => {
      const saved = await savedPage(solution, ids(1)); await saved.answer(path(1), { status: 200, body: renamed() });
      same([states(saved), saved.text('.failed').includes(UNFAMILIAR), saved.all('.retry, .retry-all').length], [['.failed'], true, 0], 'Сервер переименовал поле. Избранная заявка — .failed «Сервер ответил в незнакомом виде…», повторять нечего.');
      const list = await stage3(solution, '/issues'); await list.answer('/api/issues', { status: 200, body: { items: [startingIssues()[1], renamed()], total: 2, page: 0, size: 10 } });
      same([list.text('.failed').includes(UNFAMILIAR), list.all('.retry, .issue-row').length], [true, 0], 'В списке то же самое, и без кнопки «Повторить».');
      const detail = await stage3(solution, '/issues/ISS-001'); await detail.answer(path(1), { status: 200, body: renamed() }); same([detail.text('.failed').includes(UNFAMILIAR), detail.all('.retry').length], [true, 0], 'На странице заявки тоже.');
      const good = await stage3(solution, '/issues/ISS-001'); await good.answer(path(1), { status: 200, body: { ...good.http.model.issues.find(({ id }) => id === 'ISS-001'), tags: ['почта'] } }); same(good.all('.description').length, 1, 'Сервер добавил поле, о котором страница не знает. Это не повод для отказа.');
      const created = await stage3(solution, '/issues/new'); await created.typed({ title: 'Не открывается архив' }); await created.checked(); await created.submit(); await created.answer('/api/issues', { status: 201, body: renamed() });
      same([await created.shown('.unknown', '.problem'), created.writes().length], [['.unknown'], 1], 'Заявка могла создаться, а ответ непонятен: это неизвестный итог, .unknown.');
    }),
    model: (solution, context) => assertUiTypes(context, `
      import { issueSchema } from './issue.schema';
      import type { Issue } from './models';
      import type { TypeOf } from './schema';
      type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
      const oneModel: Same<Issue, TypeOf<typeof issueSchema>> = true;
    `),
    frame: async solution => {
      need(solution, 'App', 'appConfig');
      const view = await stage3(solution, '/issues'), main = view.find('main'), focused = () => (document.activeElement === main ? 'main' : document.activeElement?.getAttribute('name') ?? document.activeElement?.tagName);
      same(focused(), 'BODY', 'Приложение только открылось: фокус никто не трогает.');
      const [first] = view.all('a[href], button, input, select, textarea, [tabindex]'); same([first?.classList.contains('skip-link'), first?.textContent.trim()], [true, 'К содержанию'], 'Первый элемент под Tab — .skip-link «К содержанию».');
      const press = new MouseEvent('click', { bubbles: true, cancelable: true }); first.dispatchEvent(press); await view.stable();
      same([focused(), view.url()], ['main', '/issues'], 'Ссылка «К содержанию» переводит фокус в main и не меняет адрес.'); ok(first.tagName !== 'A' || press.defaultPrevented, 'Адреса считаются от <base href="/">, поэтому #main увёл бы на главную. Отмените переход: $event.preventDefault().');
      await view.answer('/api/issues'); const field = view.field('q'); field.focus(); await view.type(field, 'письмо'); await tick(330); await view.stable();
      same([focused(), view.parameters()], ['q', { q: 'письмо' }], 'Человек печатает в поиске, меняется только отбор: фокус остаётся в поле.');
      await view.go('/issues/ISS-003?q=письмо'); same(focused(), 'main', 'Открылась другая страница: фокус в main, иначе человек с клавиатурой начинает с начала документа.');
      field.focus(); document.activeElement.blur(); await view.back(); same(focused(), 'main', 'После «Назад» — тоже.');
    },
    axe: async solution => {
      const clean = async (view, place) => same(await violations(view.element), [], `axe находит нарушения: ${place}.`);
      const list = await stage3(solution, '/issues'); await clean(list, 'список загружается'); await list.answer('/api/summary'); await list.answer('/api/issues'); await clean(list, 'список');
      const detail = await stage3(solution, '/issues/ISS-003'); await detail.answer(path(3)); await clean(detail, 'страница заявки');
      const editor = await stage3(solution, '/issues/new'); await editor.submit(); await clean(editor, 'форма с ошибками');
      const saved = await savedPage(solution, ids(1, 2, 404, 4, 5)); await saved.answer(path(1)); await saved.fail(path(2), 503, 'Сервер перегружен.'); await clean(saved, 'избранное загружается'); await saved.answer(path(404)); await clean(saved, 'избранное, среди заявок есть удалённая');
      await clean(await stage3(solution, '/nowhere'), 'страница не найдена');
    },
    clean: async solution => {
      const view = await savedPage(solution, ids(1, 404, 3, 405)); await view.answer(path(1)); await view.answer(path(404));
      ok(view.find('.clean').textContent.includes('1'), 'Нашлась удалённая заявка: появилась кнопка .clean с их числом.');
      await view.answer(path(3)); await view.answer(path(405)); const button = view.find('.clean'), asked = loads(view).length; ok(button.textContent.includes('2'), 'Удалённых заявок стало две, число на кнопке — тоже.');
      button.focus(); await view.click(button); same([stored(), items(view), count(view), loads(view).length - asked, view.all('.clean').length], [ids(1, 3), ids(1, 3), 2, 0, 0], '.clean убирает из избранного только удалённые заявки: из хранилища, со страницы и из счётчика. Запросов не прибавилось, кнопки больше нет.');
      ok(!lost(), 'Кнопка .clean исчезла вместе с фокусом. Отдайте его заголовку.');
    },
    own: ownSpecs([app('saved-queue.spec.ts')], { minimum: 5, ...spec }),
    ...specSuite({
      application: 'w14-workshop-ex1', spec: app('saved-queue.spec.ts'), minimum: 5, ...spec,
      broken: {
        limit: ['одновременно загружаются не больше двух заявок.', LIST, 'mergeMap(id => this.load(id), LIMIT)', 'mergeMap(id => this.load(id))'],
        cancel: ['запрос убранной заявки отменяется.', LIST, '        takeUntil(this.removed$.pipe(filter(removed => removed === id))),\n', ''],
        all: ['.retry-all повторяет только неудачные заявки.', PAGE, 'list.retry(...retryable)', 'list.retry(...saved.ids())'],
        shape: ['заявка незнакомого вида — это отказ, и повторить его не предлагают.', app('issue.service.ts'), 'checked(issueSchema),\n', 'map(value => value as Issue),\n'],
        status: ['о загрузке и её итоге сообщает role="status".', PAGE, ' role="status"', ''],
        clean: ['.clean убирает только удалённые заявки.', PAGE, 'saved.remove(...gone)', 'saved.remove(...saved.ids())'],
      },
    }),
  }, app('app.config.ts'), ['app.ts', 'app.html', 'models.ts', 'issue.service.ts', 'issues-list.html', 'issue-detail.html'].map(app), {
    startFrom: 'w13-workshop-ex1', creates: ['explain.ts', 'load-state.ts', 'issue-editor.html', 'star.ts', 'saved.ts', 'saved-issue.ts', 'saved-page.ts', 'schema.ts', 'issue.schema.ts', 'bad-response.ts', 'saved-issues.ts', 'audit.ts', 'saved-queue.spec.ts'].map(app), timeoutMs: 60000,
  }),
};
