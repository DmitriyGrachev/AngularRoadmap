import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { frozen, need, ok, same, target } from './define.mjs';
import { emitted, members, render } from './render.mjs';

const component = (checks, file, editablePaths = [file]) => target(checks, { kind: 'component', file, editablePaths });
/** Text of the learner's file without comments. */
export const sourceOf = async (context, file) => (await readFile(join(dirname(context.solutionFile), file), 'utf8')).replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|^\s*\/\/.*$/gm, '');

const row = (id, change = {}) => ({ id, title: `Заявка ${id}`, priority: 'MEDIUM', progress: 0, overdue: false, assignee: null, ...change });
const ready = (...issues) => ({ inputs: { state: frozen({ kind: 'ready', issues }) } });
const letter = frozen({ id: 'ISS-001', title: 'Не приходит письмо', status: 'OPEN', createdAt: '2026-10-01T09:05:00Z' });

const task = (id, status = 'OPEN', change = {}) => frozen({ id, title: `Заявка ${id}`, status, priority: 'MEDIUM', ...change });
/** What the board shows: ids of the cards in every column. */
const columnsOf = view => view.all('board-column').map(column => [...column.querySelectorAll('issue-card')].map(card => /ISS-\d+/.exec(card.textContent)?.[0]));

export const week06 = {
  'w6-01-ex1': component({
    header: async solution => {
      need(solution, 'App');
      const view = await render(solution.App);
      ok(view.all('app-header').length === 1, 'В шаблоне App нет тега <app-header />. Нужны три шага: import вверху файла, AppHeader в imports декоратора, тег в шаблоне.');
      same([view.texts('app-header header h1'), view.texts('app-header header p')], [['Заявки'], ['Команда: Поддержка']], 'Внутри app-header нужен <header> с <h1> и абзацем.');
    },
    'header-fields': async (solution, context) => {
      const source = await sourceOf(context, 'app-header.ts');
      ok(/\{\{\s*title\s*\}\}/.test(source) && /\{\{\s*team\s*\}\}/.test(source), 'Текст шапки берётся из полей класса: {{ title }} и {{ team }}.');
    },
    summary: async solution => {
      need(solution, 'App');
      const view = await render(solution.App);
      ok(view.all('main issue-summary').length === 1, 'Сводка стоит внутри <main>: добавьте IssueSummary в imports и тег <issue-summary />.');
      same([view.texts('issue-summary h2'), view.texts('issue-summary .total'), view.texts('issue-summary .open')], [['Сводка'], ['Всего заявок: 4'], ['Открытых: 2, это 50%']], 'Сводка показывает заголовок и два числа.');
    },
    'summary-file': async (solution, context) => {
      ok(/templateUrl:\s*['"`]\.\/issue-summary\.html/.test(await sourceOf(context, 'issue-summary.ts')), 'Разметка сводки лежит в отдельном файле: templateUrl: \'./issue-summary.html\'.');
      const html = await sourceOf(context, 'issue-summary.html');
      ok((html.match(/\{\{/g) ?? []).length >= 3 && !/>[^<{]*\b(4|2|50)\b/.test(html), 'Числа приходят из полей класса через {{ }}, а не написаны в разметке: завтра заявок станет больше.');
    },
    order: async solution => {
      const view = await render(solution.App), header = view.find('app-header'), main = view.find('main');
      ok(header.compareDocumentPosition(main) & 4, 'Шапка стоит перед <main>.');
      ok(!view.text().includes('Здесь появится сводка'), 'Временный текст из заготовки больше не нужен.');
    },
  }, 'app.ts', ['app.ts', 'app-header.ts', 'issue-summary.ts', 'issue-summary.html']),

  'w6-02-ex1': component({
    list: async solution => {
      need(solution, 'IssueList');
      const view = await render(solution.IssueList);
      same(view.all('li').map(row => row.dataset.id), ['ISS-001', 'ISS-002', 'ISS-003'], 'На каждую заявку — один li с атрибутом data-id: [attr.data-id]="issue.id".');
      same([view.texts('li button'), view.texts('li .status')], [['Не приходит письмо', 'Кнопка <b>Сохранить</b> не отвечает', 'Обновить справку'], ['Открыта', 'В работе', 'Закрыта']], 'В строке — кнопка с темой и .status с подписью из STATUS_LABELS.');
      same(view.all('li b').length, 0, 'Тема выводится как текст через {{ }}. innerHTML выполнил бы чужую разметку.');
    },
    select: async solution => {
      const view = await render(solution.IssueList), pressed = () => view.all('li button').map(button => button.getAttribute('aria-pressed'));
      same([view.text('.selected'), pressed()], ['Выбрано: ничего', ['false', 'false', 'false']], 'До нажатия ничего не выбрано. Атрибут пишется через [attr.aria-pressed]: тогда false превращается в текст "false".');
      await view.click('[data-id=ISS-002] button');
      same([view.component.selectedId(), view.text('.selected'), pressed()], ['ISS-002', 'Выбрано: ISS-002', ['false', 'true', 'false']], 'Нажатие на тему выбирает заявку.');
      await view.click('[data-id=ISS-003] button');
      same(pressed(), ['false', 'false', 'true'], 'Выбрана может быть только одна заявка.');
      await view.click('[data-id=ISS-003] button');
      same([view.component.selectedId(), view.text('.selected')], [null, 'Выбрано: ничего'], 'Повторное нажатие снимает выбор: в selectedId снова null.');
    },
    clear: async solution => {
      const view = await render(solution.IssueList);
      ok(view.find('button.clear').disabled, 'Пока ничего не выбрано, «Снять выбор» выключена. Запись disabled="…" выключит кнопку навсегда, нужна привязка [disabled]="…".');
      await view.click('[data-id=ISS-001] button');
      ok(!view.find('button.clear').disabled, 'После выбора кнопка включается.');
      await view.click('button.clear');
      same([view.component.selectedId(), view.find('button.clear').disabled], [null, true], '«Снять выбор» возвращает null и снова выключается.');
    },
    empty: async solution => {
      const view = await render(solution.IssueList);
      ok(view.all('.empty').length === 0, 'Пока заявки есть, сообщения о пустом списке на странице нет.');
      view.component.issues.set([]); await view.stable();
      same([view.texts('.empty'), view.all('ul').length], [['Заявок нет'], 0], 'Без заявок вместо списка видно «Заявок нет»: @if и @else.');
    },
    track: async solution => {
      const view = await render(solution.IssueList), first = view.find('[data-id=ISS-001]');
      view.component.issues.set(view.component.issues().map(issue => ({ ...issue })).reverse()); await view.stable();
      ok(view.find('[data-id=ISS-001]') === first, 'После обновления данных строка ISS-001 создана заново: фокус и ввод в ней потерялись бы. Сопоставляйте строки по id: track issue.id.');
    },
  }, 'issue-list.ts'),

  'w6-03-ex1': component({
    card: async solution => {
      need(solution, 'IssueCard', 'IssueList');
      const view = await render(solution.IssueCard, { inputs: { issue: letter } });
      same([view.texts('h3'), view.texts('.status'), view.texts('button')], [['Не приходит письмо'], ['Открыта'], ['Взять в работу']], 'Карточка показывает тему, подпись статуса и действие.');
      await view.set({ issue: frozen({ ...letter, title: 'Письмо пришло', status: 'DONE' }) });
      same([view.texts('h3'), view.texts('.status'), view.texts('button')], [['Письмо пришло'], ['Закрыта'], ['Открыть снова']], 'Родитель передал новую заявку, а карточка показывает старую. Читайте вход в шаблоне: issue(), а не копируйте его в поле.');
    },
    date: async solution => {
      const view = await render(solution.IssueCard, { inputs: { issue: { ...letter, createdAt: '2026-10-02T21:40:00Z' } } });
      same([view.texts('time'), view.find('time').getAttribute('datetime')], [['02.10.2026 21:40'], '2026-10-02T21:40:00Z'], "Дату форматирует pipe: date: 'dd.MM.yyyy HH:mm' : 'UTC'. Без пояса день зависел бы от компьютера.");
    },
    request: async solution => {
      const view = await render(solution.IssueCard, { inputs: { issue: letter } }), requests = emitted(view, 'statusRequested');
      await view.click('button');
      same(requests, [{ id: 'ISS-001', status: 'IN_PROGRESS' }], 'Нажатие сообщает родителю id и следующий статус.');
      same(view.texts('.status'), ['Открыта'], 'Сама карточка статус не меняет: решение за родителем.');
      await view.set({ issue: frozen({ ...letter, id: 'ISS-009', status: 'DONE' }) }); await view.click('button');
      same(requests.at(-1), { id: 'ISS-009', status: 'OPEN' }, 'После DONE следует OPEN, а id берётся из текущей заявки.');
    },
    busy: async solution => {
      const view = await render(solution.IssueCard, { inputs: { issue: letter } });
      ok(!view.find('button').disabled, 'Вход busy необязателен: без него кнопка доступна.');
      await view.set({ busy: true });
      ok(view.find('button').disabled, 'При busy кнопка выключена.');
    },
    list: async solution => {
      const view = await render(solution.IssueList);
      same(view.all('li issue-card').length, 3, 'В каждом li — <issue-card>. Не забудьте imports: [IssueCard].');
      const before = view.component.issues(), [first, , third] = before;
      await view.click(view.all('issue-card button')[0]);
      same(view.texts('issue-card .status'), ['В работе', 'В работе', 'Закрыта'], 'Нажатие в карточке меняет статус этой заявки в списке: (statusRequested)="changeStatus($event)".');
      const after = view.component.issues();
      same([first.status, after !== before, after[0] !== first, after[2] === third], ['OPEN', true, true, true], 'Список и заявка заменяются копиями: { ...issue, status }. Остальные заявки остаются прежними объектами.');
      await view.click(view.all('issue-card button')[2]);
      same(view.texts('issue-card .status'), ['В работе', 'В работе', 'Открыта'], 'Карточки меняются независимо.');
    },
    owner: async solution => {
      const view = await render(solution.IssueList), statuses = () => view.component.issues().map(issue => issue.status);
      view.component.changeStatus({ id: 'ISS-999', status: 'DONE' }); await view.stable();
      same(statuses(), ['OPEN', 'IN_PROGRESS', 'DONE'], 'Неизвестный id ничего не меняет.');
      view.component.savingId.set('ISS-002'); await view.stable();
      same(view.all('issue-card button').map(button => button.disabled), [false, true, false], 'busy получает только карточка заявки savingId.');
    },
  }, 'issue-list.ts', ['issue-card.ts', 'issue-list.ts']),

  'w6-04-ex1': component({
    derived: async solution => {
      need(solution, 'IssuePanel');
      const { component: panel } = await render(solution.IssuePanel);
      members(panel, 'visible', 'counts', 'summary');
      same([panel.visible().length, panel.counts(), panel.summary()], [6, { OPEN: 3, IN_PROGRESS: 1, DONE: 2 }, 'Показано 6 из 6, открытых 3'], 'Без условий видны все заявки.');
      panel.query.set('  ПИСЬМО '); panel.status.set('OPEN');
      same([panel.visible().map(issue => issue.id), panel.summary()], [['ISS-001', 'ISS-004'], 'Показано 2 из 6, открытых 3'], 'Оба условия действуют вместе, регистр и крайние пробелы не важны.');
      same(panel.counts(), { OPEN: 3, IN_PROGRESS: 1, DONE: 2 }, 'counts считает все заявки, а не только видимые.');
    },
    cached: async solution => {
      const { component } = await render(solution.IssuePanel), panel = members(component, 'visible', 'counts'), first = panel.visible();
      ok(panel.visible() === first && panel.counts() === panel.counts(), 'Два чтения подряд дали разные массивы: значит, список считается заново при каждом обращении. computed помнит результат, пока исходные signals не изменились.');
      ok(typeof panel.visible.set !== 'function', 'visible — производное значение: записывать в него нечего. Замените signal на computed.');
    },
    advance: async solution => {
      const { component } = await render(solution.IssuePanel), panel = members(component, 'advance', 'counts', 'summary'), before = panel.issues();
      panel.advance('ISS-001');
      same([before[0].status, panel.issues()[0].status, panel.issues()[1] === before[1]], ['OPEN', 'IN_PROGRESS', true], 'Меняется копия одной заявки: update и { ...issue, status }.');
      same([panel.counts(), panel.summary()], [{ OPEN: 2, IN_PROGRESS: 2, DONE: 2 }, 'Показано 6 из 6, открытых 2'], 'Счётчики следуют за списком сами.');
      panel.advance('ISS-999');
      same(panel.issues().map(issue => issue.status), ['IN_PROGRESS', 'IN_PROGRESS', 'DONE', 'OPEN', 'OPEN', 'DONE'], 'Неизвестный id ничего не меняет.');
    },
    screen: async solution => {
      const view = await render(solution.IssuePanel), rows = () => view.all('li[data-id]').map(row => row.dataset.id);
      await view.type('input[type=search]', 'письм');
      same([rows(), view.text('.summary')], [['ISS-001', 'ISS-004', 'ISS-006'], 'Показано 3 из 6, открытых 3'], 'Список показывает visible, а .summary — summary.');
      await view.type('select', 'OPEN');
      same(rows(), ['ISS-001', 'ISS-004'], 'Выбор статуса сужает список.');
      await view.click('[data-id=ISS-001] button');
      same([rows(), view.text('.summary'), view.texts('option')], [['ISS-004'], 'Показано 1 из 6, открытых 2', ['Все', 'Открыта (2)', 'В работе (2)', 'Закрыта (2)']], 'После «Дальше» заявка уходит из фильтра, а числа обновляются везде.');
    },
    reset: async solution => {
      const view = await render(solution.IssuePanel);
      await view.type('input[type=search]', 'нет такого'); await view.type('select', 'DONE');
      ok(view.all('li[data-id]').length === 0 && view.all('li.empty').length === 1, 'Когда ничего не найдено, в списке стоит .empty: @empty внутри @for.');
      await view.click('.reset');
      same([view.all('li[data-id]').length, view.find('input').value, view.find('select').value], [6, '', 'ALL'], 'Сброс возвращает список и поля. Поля следуют за состоянием, если связать их: [value]="query()" и [value]="status()".');
    },
  }, 'issue-panel.ts'),

  'w6-05-ex1': component({
    'two-way': async solution => {
      need(solution, 'SearchBox', 'IssueTable');
      const view = await render(solution.SearchBox, { inputs: { text: 'письмо' } }), texts = emitted(view, 'text');
      same(view.find('input').value, 'письмо', 'Поле показывает значение от родителя: [value]="text()".');
      await view.type('input', 'вход');
      same([texts, view.component.text()], [['вход'], 'вход'], 'Ввод меняет text: родитель узнаёт о новом значении.');
      await view.set({ text: '' });
      same(view.find('input').value, '', 'Родитель очистил текст, и поле тоже очистилось.');
    },
    keys: async solution => {
      const view = await render(solution.SearchBox), sent = emitted(view, 'submitted');
      await view.type('input', '  вход '); await view.key('input', 'a'); await view.key('input', 'Enter');
      same(sent, ['вход'], 'Enter отправляет текст без крайних пробелов, остальные клавиши — ничего: (keydown.enter).');
      await view.key('input', 'Escape');
      same([view.component.text(), view.find('input').value, sent.length], ['', '', 1], 'Escape очищает текст: (keydown.escape).');
    },
    clear: async solution => {
      const view = await render(solution.SearchBox);
      ok(view.all('.clear').length === 0, 'Пока текста нет, кнопки .clear нет.');
      await view.type('input', 'вход');
      view.find('.clear').focus(); await view.click('.clear');
      same([view.component.text(), view.all('.clear').length], ['', 0], 'Кнопка очищает текст и исчезает.');
      ok(document.activeElement === view.find('input'), 'После очистки фокус возвращается в поле, иначе он пропадёт вместе с кнопкой: #field и field.focus().');
    },
    states: async solution => {
      const view = await render(solution.IssueTable, { inputs: { state: { kind: 'loading' } } }), retries = emitted(view, 'retry');
      same([view.texts('[role=status]'), view.all('table, [role=alert]').length], [['Загружаем…'], 0], 'При loading видна только загрузка.');
      await view.set({ state: { kind: 'failed', message: 'Нет связи' } });
      same([view.texts('[role=alert]'), view.texts('.retry'), view.all('table, [role=status]').length], [['Нет связи'], ['Повторить'], 0], 'При failed видны сообщение и кнопка.');
      await view.click('.retry');
      same(retries.length, 1, 'Кнопка отправляет событие retry.');
      await view.set({ state: { kind: 'ready', issues: [row('1')] } });
      same([view.all('table').length, view.all('[role=alert], [role=status], .retry').length], [1, 0], 'При ready видна только таблица.');
    },
    rows: async solution => {
      const view = await render(solution.IssueTable, ready(row('1', { title: 'Письмо', priority: 'HIGH', assignee: { name: 'Анна' } }), row('2', { title: 'Вход', priority: 'LOW' })));
      same(view.all('tbody tr').map(line => [...line.children].slice(0, 4).map(cell => cell.textContent.trim())), [['1', 'Письмо', 'Высокая', 'Анна'], ['2', 'Вход', 'Низкая', 'не назначен']], 'Колонки: номер с единицы ($index + 1), тема, срочность, исполнитель.');
      same(view.all('tbody td:nth-child(3)').map(cell => cell.className), ['priority-high', 'priority-low'], 'Класс ячейки зависит от срочности: [class]="\'priority-\' + …".');
    },
    marks: async solution => {
      const view = await render(solution.IssueTable, ready(row('1', { overdue: true, progress: 40 }), row('2', { progress: 100 }), row('3')));
      same(view.all('tbody tr').map(line => [...line.classList]), [['overdue'], ['done'], []], 'Классы строки включаются условием: [class.overdue]="…" и [class.done]="…".');
      same(view.all('.bar span').map(bar => bar.style.width), ['40%', '100%', '0%'], 'Ширина полосы равна готовности: [style.width.%]="issue.progress".');
    },
    empty: async solution => {
      const view = await render(solution.IssueTable, { inputs: { state: { kind: 'ready', issues: [] }, query: 'письмо' } });
      same([view.texts('tbody tr'), view.find('td.empty').colSpan], [['По запросу «письмо» ничего не найдено'], 5], 'Без заявок в таблице одна строка на пять колонок: @empty и colspan="5".');
    },
  }, 'issue-table.ts', ['search-box.ts', 'issue-table.ts']),

  'w6-workshop-ex1': component({
    card: async solution => {
      need(solution, 'IssueCard', 'BoardColumn', 'BoardToolbar', 'IssueBoard');
      const view = await render(solution.IssueCard, { inputs: { issue: task('ISS-007', 'IN_PROGRESS', { title: 'Письмо', priority: 'HIGH' }) } }), moves = emitted(view, 'moveRequested');
      same([view.texts('h3'), view.texts('.priority-high'), view.text().includes('ISS-007')], [['Письмо'], ['Высокая'], true], 'Карточка показывает тему, номер и срочность.');
      await view.click('.back'); await view.click('.forward');
      same(moves, [{ id: 'ISS-007', status: 'OPEN' }, { id: 'ISS-007', status: 'DONE' }], 'Кнопки просят перенести заявку в соседние колонки.');
      await view.set({ issue: task('ISS-001') });
      same([view.all('.back').length, view.all('.forward').length], [0, 1], 'В первой колонке нет кнопки «назад».');
      ok(!view.find('.forward').disabled, 'Вход full необязателен: без него кнопки доступны.');
      await view.set({ full: ['IN_PROGRESS'] });
      ok(view.find('.forward').disabled, 'Кнопка в заполненную колонку выключена.');
      await view.set({ issue: task('ISS-003', 'DONE') });
      same([view.all('.forward').length, view.find('.back').disabled], [0, true], 'В последней колонке нет «вперёд», а «назад» в заполненную колонку выключена.');
    },
    column: async solution => {
      const issues = [task('ISS-002', 'IN_PROGRESS'), task('ISS-007', 'IN_PROGRESS')];
      const view = await render(solution.BoardColumn, { inputs: { status: 'IN_PROGRESS', issues } }), moves = emitted(view, 'moveRequested');
      same([view.texts('h2'), view.all('issue-card').length, view.all('.limit, .empty').length], [['В работе · 2'], 2, 0], 'Колонка показывает подпись, число и карточки. Без limit строки о пределе нет.');
      await view.click('issue-card .forward');
      same(moves, [{ id: 'ISS-002', status: 'DONE' }], 'Событие карточки не всплывает само: колонка отправляет своё moveRequested.');
      await view.set({ limit: 3, total: 3, full: ['IN_PROGRESS'] });
      same([view.texts('.limit'), view.find('.limit').classList.contains('full')], [['Занято 3 из 3'], true], 'Предел считается по total и подсвечивается, когда колонка заполнена.');
      await view.set({ issues: [], total: 2, full: [] });
      same([view.texts('h2'), view.texts('.empty'), view.texts('.limit'), view.find('.limit').classList.contains('full')], [['В работе · 0'], ['Пусто'], ['Занято 2 из 3'], false], 'Без показанных карточек видно «Пусто», а занятые места считаются по-прежнему.');
    },
    toolbar: async solution => {
      const view = await render(solution.BoardToolbar, { inputs: { found: 4 } }), texts = emitted(view, 'query'), priorities = emitted(view, 'priority');
      same([view.texts('.found'), view.all('.reset').length], [['Найдено: 4'], 0], 'Панель показывает found. Пока условий нет, сбрасывать нечего.');
      await view.type('input', 'письмо'); await view.type('select', 'HIGH');
      same([texts, priorities, view.all('.reset').length], [['письмо'], ['HIGH'], 1], 'Оба условия двусторонние: model().');
      await view.click('.reset');
      same([texts.at(-1), priorities.at(-1), view.find('input').value, view.find('select').value, view.all('.reset').length], ['', 'ALL', '', 'ALL', 0], 'Сброс возвращает оба условия и поля.');
    },
    board: async solution => {
      const view = await render(solution.IssueBoard);
      same([view.texts('.columns h2'), columnsOf(view)], [['Открыта · 5', 'В работе · 2', 'Закрыта · 3'], [['ISS-001', 'ISS-004', 'ISS-005', 'ISS-008', 'ISS-009'], ['ISS-002', 'ISS-007'], ['ISS-003', 'ISS-006', 'ISS-010']]], 'Три колонки по порядку STATUSES, заявки — в порядке исходного списка.');
      same([view.texts('.limit'), view.texts('.found')], [['Занято 2 из 3'], ['Найдено: 10']], 'Предел есть только у «В работе», панель показывает число найденных.');
    },
    filter: async solution => {
      const view = await render(solution.IssueBoard);
      await view.type('board-toolbar input', '  ПИСЬМ');
      same([columnsOf(view), view.texts('.found'), view.texts('.limit')], [[['ISS-001', 'ISS-004'], [], ['ISS-006']], ['Найдено: 3'], ['Занято 2 из 3']], 'Поиск сужает все колонки, но занятые места считаются по всем заявкам.');
      await view.type('board-toolbar select', 'LOW');
      same(columnsOf(view), [[], [], ['ISS-006']], 'Срочность и поиск действуют вместе.');
      await view.click('.reset');
      same(view.texts('.found'), ['Найдено: 10'], 'После сброса видны все заявки.');
    },
    move: async solution => {
      const view = await render(solution.IssueBoard), before = members(view.component, 'issues', 'move').issues();
      await view.click('issue-card .forward');
      same([columnsOf(view).map(column => column.length), view.text('.message')], [[4, 3, 3], 'ISS-001 → В работе'], 'Заявка переходит в соседнюю колонку, а .message сообщает об этом.');
      same([before[0].status, view.component.issues()[0].status, view.component.issues()[1] === before[1]], ['OPEN', 'IN_PROGRESS', true], 'Меняется копия одной заявки.');
      view.component.move({ id: 'ISS-999', status: 'DONE' }); await view.stable();
      same(columnsOf(view).map(column => column.length), [4, 3, 3], 'Неизвестная заявка ничего не меняет.');
    },
    limit: async solution => {
      const view = await render(solution.IssueBoard), [open, , done] = view.all('board-column'), disabled = column => [...column.querySelectorAll('button')].every(button => button.disabled);
      await view.click('issue-card .forward');
      ok(disabled(open) && disabled(done), 'Три заявки в работе: кнопки «В работе» выключены и у открытых, и у закрытых.');
      ok(view.find('.limit').classList.contains('full'), 'Заполненная колонка отмечена классом full.');
      view.component.move({ id: 'ISS-004', status: 'IN_PROGRESS' }); await view.stable();
      same([view.component.issues()[3].status, view.text('.message')], ['OPEN', 'Колонка «В работе» заполнена: сначала закройте заявку'], 'Выключенной кнопки мало: правило проверяет владелец данных, в методе move.');
      await view.click(view.all('board-column')[1].querySelector('.forward'));
      ok(!disabled(open), 'Закрыли одну заявку — место освободилось.');
    },
  }, 'issue-board.ts', ['issue-card.ts', 'board-column.ts', 'board-toolbar.ts', 'issue-board.ts']),
};
