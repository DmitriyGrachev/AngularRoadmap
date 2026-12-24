import { installBrowser } from '../solution-loader.mjs';
import { assertHonestTypes, assertProject, assertTypes, assertUnionGuarded } from '../type-check.mjs';
import { deferred, frozen, loadFile, need, ok, rejected, same, target, thrown, tick } from './define.mjs';
import { suite } from './suites.mjs';

const TYPES = { file: 'solution.ts' };

const FILES = ['model.ts', 'parser.ts', 'api.ts', 'issue-list.ts'];
const listSuite = suite({ exercise: 'w5-workshop-ex1', test: 'issue-list.test.ts', minimum: 4, promises: 'удачную загрузку, отказ, опоздавший ответ, смену статуса' });
const raw = (id, change = {}) => ({ id, title: `Заявка ${id}`, description: '', status: 'OPEN', priority: 'LOW', createdAt: '2026-10-01T09:00:00Z', ...change });
const reply = (body, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

/** The learner's list with an api whose answers the check releases one by one. */
async function openList(project) {
  const { IssueList } = await loadFile(project, 'issue-list.ts');
  ok(IssueList, 'Не найден экспорт IssueList в issue-list.ts.');
  const calls = [], call = kind => (...args) => { const item = { kind, args, ...deferred() }; calls.push(item); return item.promise; };
  const list = new IssueList({ list: call('list'), change: call('change') });
  for (const name of ['subscribe', 'load', 'advance']) ok(typeof list[name] === 'function', `У IssueList нет метода ${name}.`);
  return { list, calls };
}
/** The learner's createIssueApi with the methods the contract promises. */
async function openApi(project) {
  const { ApiError, createIssueApi } = await loadFile(project, 'api.ts');
  need({ ApiError, createIssueApi }, 'ApiError', 'createIssueApi');
  return { ApiError, createIssueApi: request => {
    const api = createIssueApi(request);
    for (const name of ['list', 'create', 'change']) ok(typeof api?.[name] === 'function', `createIssueApi возвращает объект без метода ${name}.`);
    return api;
  } };
}
const loaded = async (project, issues) => {
  const opened = await openList(project), done = opened.list.load({});
  opened.calls[0].resolve({ items: issues, total: issues.length }); await done;
  return opened;
};

export const week05 = {
  'w5-01-ex1': target({
    types: (solution, context) => assertTypes(context, `
      import { countByStatus, daysLeft, describe, titleOf, type Issue, type Person, type Status } from './solution.ts';
      const anna: Person = { id: '7', name: 'Анна' };
      const full: Issue = { id: '1', title: 'Письмо', status: 'OPEN', assignee: anna, dueDate: '2026-12-31', tags: ['почта'] };
      const free: Issue = { id: '2', title: 'Вход', status: 'DONE', assignee: null, tags: [] };
      const text: string = describe(full);
      const title: string = titleOf([full, free], '1');
      const counts: Record<Status, number> = countByStatus([full, free]);
      const days: number | undefined = daysLeft(full, '2026-12-24');
      const tag: string | undefined = full.tags[0];
      // @ts-expect-error: Status разрешает только три значения, OPNE — опечатка.
      const typo: Status = 'OPNE';
      // @ts-expect-error: Без темы заявки не бывает.
      const untitled: Issue = { id: '3', status: 'OPEN', assignee: null, tags: [] };
      // @ts-expect-error: Поле assignee есть всегда, отсутствие исполнителя записывается как null.
      const forgotten: Issue = { id: '3', title: 'Тема', status: 'OPEN', tags: [] };
      // @ts-expect-error: Срок — строка.
      const late: Issue = { id: '3', title: 'Тема', status: 'OPEN', assignee: null, dueDate: 5, tags: [] };
      // @ts-expect-error: Список tags — только для чтения.
      full.tags.push('срочно');
      // @ts-expect-error: describe принимает заявку, а не её номер.
      describe('1');
      // @ts-expect-error: daysLeft принимает дату строкой.
      daysLeft(full, 20261224);
      // @ts-expect-error: Без срока результат — undefined, поэтому складывать его сразу нельзя.
      daysLeft(full, '2026-12-24') + 1;
    `),
    'no-escape': (solution, context) => assertHonestTypes(context),
    describe: solution => {
      need(solution, 'describe');
      const issue = { id: 'ISS-1', title: 'Не приходит письмо', status: 'OPEN', assignee: { id: '7', name: 'Анна' }, tags: [] };
      same(solution.describe(issue), 'ISS-1 Не приходит письмо — Анна', 'Подпись собирается из номера, темы и имени.');
      same(solution.describe({ ...issue, assignee: null }), 'ISS-1 Не приходит письмо — не назначен', 'Без исполнителя подпись говорит «не назначен», а не падает.');
    },
    'title-of': solution => {
      need(solution, 'titleOf');
      const issues = frozen([{ id: '1', title: 'Письмо' }, { id: '2', title: 'Вход' }]);
      same([solution.titleOf(issues, '2'), solution.titleOf(issues, '9')], ['Вход', 'Заявка не найдена'], 'find может ничего не найти: обработайте undefined.');
    },
    'count-by-status': solution => {
      need(solution, 'countByStatus');
      same(solution.countByStatus(frozen(['OPEN', 'DONE', 'OPEN'].map(status => ({ status })))), { OPEN: 2, IN_PROGRESS: 0, DONE: 1 }, 'В ответе есть все три статуса, начиная с нуля. undefined + 1 даёт NaN.');
      same(solution.countByStatus([]), { OPEN: 0, IN_PROGRESS: 0, DONE: 0 }, 'Пустой список даёт три нуля.');
    },
    'days-left': solution => {
      need(solution, 'daysLeft');
      same([solution.daysLeft({ dueDate: '2026-12-31' }, '2026-12-24'), solution.daysLeft({ dueDate: '2026-12-20' }, '2026-12-24')], [7, -4], 'Строки с датами сначала превращают в миллисекунды: Date.parse.');
      same(solution.daysLeft({}, '2026-12-24'), undefined, 'Срока нет — результата нет.');
    },
  }, TYPES),

  'w5-02-ex1': target({
    types: (solution, context) => assertTypes(context, `
      import { advance, assigneeNames, headline, reduce, STATUS_INFO, type Issue, type ListState } from './solution.ts';
      const issue: Issue = { id: '1', title: 'Письмо', status: 'OPEN', assignee: null };
      const states: ListState[] = [{ kind: 'idle' }, { kind: 'loading', attempt: 1 }, { kind: 'ready', issues: [issue] }, { kind: 'failed', message: 'Нет связи', attempt: 2 }];
      const texts: string[] = states.map(headline);
      const next: ListState = reduce({ kind: 'idle' }, { type: 'load' });
      const moved: Issue = advance(issue);
      const names: string[] = assigneeNames([issue]);
      const label: 'Открыта' = STATUS_INFO.OPEN.label;
      // @ts-expect-error: Вариант ready всегда несёт список.
      const empty: ListState = { kind: 'ready' };
      // @ts-expect-error: Загрузка не может одновременно нести текст ошибки.
      const both: ListState = { kind: 'loading', attempt: 1, message: 'Нет связи' };
      // @ts-expect-error: Такого варианта нет.
      const odd: ListState = { kind: 'paused' };
    `),
    'no-escape': (solution, context) => assertHonestTypes(context),
    'new-variant': (solution, context) => assertUnionGuarded(context, 'ListState', "{ kind: 'paused' }", 'Добавили в ListState вариант paused, а компилятор промолчал: headline показал бы неверный текст. Закончите switch веткой с never.'),
    'new-status': (solution, context) => assertUnionGuarded(context, 'Status', "'BLOCKED'", 'Добавили в Status значение BLOCKED, а таблица STATUS_INFO осталась неполной без единой ошибки. Поможет satisfies Record<Status, …>.'),
    headline: solution => {
      need(solution, 'headline');
      const text = state => solution.headline(state);
      same([text({ kind: 'idle' }), text({ kind: 'loading', attempt: 1 }), text({ kind: 'loading', attempt: 2 })], ['Выберите условия', 'Загружаем…', 'Повторяем, попытка 2…'], 'До ответа заголовок объясняет, чего ждут.');
      same([text({ kind: 'ready', issues: [] }), text({ kind: 'ready', issues: [{}, {}, {}] }), text({ kind: 'failed', message: 'Нет связи', attempt: 2 })], ['Ничего не найдено', 'Найдено: 3', 'Нет связи. Попыток: 2'], 'У каждого исхода свой текст.');
      thrown(() => text({ kind: 'paused' }), 'Неизвестный вариант приходит в обход типов, например из JSON. Ветка never должна бросать ошибку, а не возвращать undefined.');
    },
    reduce: solution => {
      need(solution, 'reduce');
      const step = (state, event) => solution.reduce(frozen(state), event), issues = [{ id: '1' }];
      const loading = step({ kind: 'idle' }, { type: 'load' });
      same(loading, { kind: 'loading', attempt: 1 }, 'Первая загрузка — попытка 1.');
      same(step(loading, { type: 'loaded', issues }), { kind: 'ready', issues }, 'Ответ во время загрузки даёт готовый список.');
      const failed = step(loading, { type: 'failed', message: 'Нет связи' });
      same(failed, { kind: 'failed', message: 'Нет связи', attempt: 1 }, 'Отказ запоминает текст и номер попытки.');
      same(step(failed, { type: 'load' }), { kind: 'loading', attempt: 2 }, 'После отказа попытка следующая по номеру.');
      same(step({ kind: 'ready', issues }, { type: 'load' }), { kind: 'loading', attempt: 1 }, 'После удачи счёт начинается заново.');
      const idle = step(loading, { type: 'reset' });
      same(idle, { kind: 'idle' }, 'Сброс возвращает начальное состояние.');
      ok(step(idle, { type: 'loaded', issues }).kind === 'idle' && step({ kind: 'ready', issues }, { type: 'failed', message: 'Поздно' }).kind === 'ready', 'Опоздавший ответ или отказ ничего не меняет.');
    },
    tables: solution => {
      need(solution, 'STATUS_INFO', 'advance', 'assigneeNames');
      const issue = frozen({ id: '1', title: 'Письмо', status: 'OPEN', assignee: null });
      const first = solution.advance(issue), second = solution.advance(first), third = solution.advance(second);
      same([first, second, third].map(item => [item.status, solution.STATUS_INFO[item.status].label]), [['IN_PROGRESS', 'В работе'], ['DONE', 'Закрыта'], ['OPEN', 'Открыта']], 'Статусы идут по кругу, исходная заявка не меняется.');
      same(solution.assigneeNames(frozen(['Яна', null, 'Анна', 'Ёлка', 'Анна'].map(name => ({ assignee: name && { id: name, name } })))), ['Анна', 'Ёлка', 'Яна'], 'Имена без повторов и без пустых исполнителей, по русскому алфавиту.');
    },
    'format-value': solution => {
      need(solution, 'formatValue');
      same([0, '', null, undefined, 'Вход', 12.5, new Date('2026-12-31T10:00:00Z')].map(solution.formatValue), ['0', '—', '—', '—', 'Вход', '12.5', '2026-12-31'], 'Прочерк означает «значения нет». Ноль — значение, поэтому !value здесь не подходит.');
    },
  }, TYPES),

  'w5-03-ex1': target({
    types: (solution, context) => assertTypes(context, `
      import { applyPatch, createStore, groupBy, pluck, replaceById, type Issue, type IssuePatch, type NewIssue, type Priority, type Status, type Store } from './solution.ts';
      const issue: Issue = { id: '1', title: 'Письмо', description: '', status: 'OPEN', priority: 'LOW', createdAt: '2026-10-01T09:00:00Z' };
      const draft: NewIssue = { title: 'Вход', description: '', priority: 'HIGH' };
      const patches: IssuePatch[] = [{}, { title: 'Вход' }, { status: 'DONE' }, { priority: 'HIGH' }];
      const changed: Issue = applyPatch(issue, patches[1]);
      const titles: string[] = pluck([issue], 'title');
      const statuses: Status[] = pluck([issue], 'status');
      const years: number[] = pluck([{ year: 2008 }], 'year');
      const groups: Map<Status, Issue[]> = groupBy([issue], item => item.status);
      const lengths: Map<number, string[]> = groupBy(['а', 'бб'], text => text.length);
      const issues: Issue[] = replaceById([issue], changed);
      const people: { id: string; name: string }[] = replaceById([{ id: '7', name: 'Анна' }], { id: '7', name: 'Аня' });
      const store: Store<Issue[]> = createStore([issue]);
      const count = createStore(0);
      count.update(value => value + 1);
      const doubled: number = count.get() * 2;
      const stop: () => void = count.subscribe(value => value.toFixed());
      // @ts-expect-error: В NewIssue нет номера: его назначает сервер.
      const numbered: NewIssue = { id: '1', title: 'Вход', description: '', priority: 'HIGH' };
      // @ts-expect-error: При создании срочность обязательна.
      const half: NewIssue = { title: 'Вход', description: '' };
      // @ts-expect-error: Дату создания менять нельзя.
      const dated: IssuePatch = { createdAt: '2026-10-01' };
      // @ts-expect-error: Статус в изменении — Status, а не любая строка.
      const wrong: IssuePatch = { status: 'CLOSED' };
      // @ts-expect-error: Поля titel у заявки нет: ключом может быть только имя поля.
      pluck([issue], 'titel');
      // @ts-expect-error: replaceById требует id у элементов.
      replaceById([{ name: 'Анна' }], { name: 'Аня' });
      // @ts-expect-error: Хранилище числа не принимает строку.
      count.set('1');
    `),
    'derived-types': (solution, context) => assertTypes(context, `
      import type { IssuePatch, NewIssue } from './solution.ts';
      const draft: NewIssue = { title: 'Вход', description: '', priority: 'URGENT' };
      const patch: IssuePatch = { priority: 'URGENT', status: 'BLOCKED' };
    `, undefined, source => source.replace('priority: Priority;', "priority: Priority | 'URGENT';").replace('status: Status;', "status: Status | 'BLOCKED';")).catch(error => { throw new Error(`Поменяли в Issue типы срочности и статуса, а NewIssue или IssuePatch остались прежними. Выведите их из Issue.\n${error.message}`); }),
    'no-escape': (solution, context) => assertHonestTypes(context),
    'apply-patch': solution => {
      need(solution, 'applyPatch');
      const issue = frozen({ id: '1', title: 'Письмо', description: 'Текст', status: 'OPEN', priority: 'LOW', createdAt: '2026-10-01T09:00:00Z' });
      same(solution.applyPatch(issue, { status: 'DONE', priority: 'HIGH' }), { ...issue, status: 'DONE', priority: 'HIGH' }, 'Меняются только переданные поля.');
      same(solution.applyPatch(issue, { title: undefined, status: 'DONE' }), { ...issue, status: 'DONE' }, 'Partial разрешает явное undefined. Простой { ...issue, ...patch } затёр бы им тему.');
      same(solution.applyPatch(issue, {}), { ...issue }, 'Пустое изменение возвращает такую же заявку.');
    },
    lists: solution => {
      need(solution, 'pluck', 'groupBy', 'replaceById');
      const issues = frozen([{ id: '1', status: 'OPEN' }, { id: '2', status: 'DONE' }, { id: '3', status: 'OPEN' }]);
      same(solution.pluck(issues, 'id'), ['1', '2', '3'], 'pluck собирает значения одного поля.');
      const groups = solution.groupBy(issues, issue => issue.status);
      ok(groups instanceof Map, 'groupBy возвращает Map.');
      same([...groups], [['OPEN', [issues[0], issues[2]]], ['DONE', [issues[1]]]], 'Группы идут в порядке появления, внутри — порядок списка.');
      same(solution.replaceById(issues, { id: '2', status: 'OPEN' }).map(issue => issue.status), ['OPEN', 'OPEN', 'OPEN'], 'Заменяется элемент с тем же id.');
      same(solution.replaceById(issues, { id: '9', status: 'OPEN' }).length, 3, 'Неизвестный id список не меняет.');
    },
    store: solution => {
      need(solution, 'createStore');
      const store = solution.createStore(1), seen = [], other = [];
      const stop = store.subscribe(value => { seen.push(value); stop(); }); store.subscribe(value => other.push(value));
      same([store.get(), seen], [1, []], 'get возвращает начальное значение, подписка сама слушателя не вызывает.');
      store.set(5); store.update(value => value * 2);
      same([store.get(), other], [10, [5, 10]], 'set и update сообщают новое значение всем слушателям. Отписка одного во время рассылки не должна мешать другому.');
      same(seen, [5], 'После отписки слушатель молчит.');
    },
  }, TYPES),

  'w5-04-ex1': target({
    'strict-project': (solution, context) => assertProject(context, ['strict', 'noImplicitOverride', 'noImplicitReturns']),
    'no-escape': (solution, context) => assertHonestTypes(context, ['solution.ts', 'legacy.ts']),
    types: (solution, context) => assertTypes(context, `
      import { bindSearch, IssueRepository, openPage, Repository, textOf, type Issue } from './solution.ts';
      const repository = new IssueRepository(), short = new IssueRepository(10);
      const all: readonly Issue[] = repository.all;
      const found: Issue | undefined = short.find('1');
      const page: object = openPage('issues');
      const text: string = textOf(new Event('input'));
      const stop: () => void = bindSearch(document, value => value.toUpperCase());
      class Names extends Repository<{ id: string; name: string }> { protected override problem() { return null; } }
      // @ts-expect-error: Список нельзя менять в обход save: items — закрытое поле.
      repository.items;
      // @ts-expect-error: all — список только для чтения.
      repository.all.push({ id: '1', title: 'Вход' });
      // @ts-expect-error: problem виден только классу и наследникам: protected.
      repository.problem({ id: '1', title: '' });
      // @ts-expect-error: Предел длины — внутреннее дело хранилища: private.
      repository.maxTitle;
      // @ts-expect-error: Абстрактный класс создать нельзя.
      new Repository<Issue>();
      // @ts-expect-error: Наследник обязан объявить problem: метод абстрактный.
      class Empty extends Repository<Issue> {}
    `),
    decorator: solution => {
      need(solution, 'pages', 'openPage', 'IssuesPage', 'AboutPage');
      same([...solution.pages].map(([path, page]) => [path, page.title]), [['issues', 'Заявки'], ['about', 'О проекте']], 'Декоратор срабатывает при загрузке файла: поставьте @Page({ … }) перед каждым классом.');
      ok(solution.openPage('issues') instanceof solution.IssuesPage && solution.openPage('about') instanceof solution.AboutPage, 'openPage создаёт объект класса, записанного под этим адресом.');
      const error = thrown(() => solution.openPage('settings'), 'Для неизвестного адреса нужна ошибка.');
      ok(['issues', 'about'].every(path => error.message.includes(path)), `В тексте ошибки перечислите известные адреса. Сейчас: «${error.message}».`);
    },
    repository: solution => {
      need(solution, 'Repository', 'IssueRepository');
      const repository = new solution.IssueRepository(10);
      repository.save({ id: '1', title: 'Вход' }); repository.save({ id: '2', title: 'Письмо' }); repository.save({ id: '1', title: 'Выход' });
      same(repository.all.map(issue => `${issue.id} ${issue.title}`), ['1 Выход', '2 Письмо'], 'Запись с тем же id заменяется на своём месте.');
      same(repository.find('9'), undefined, 'Неизвестный id — undefined.');
      same(thrown(() => repository.save({ id: '3', title: '  ' }), 'Пустая тема не сохраняется.').message, 'Введите тему', 'Текст ошибки приходит из problem.');
      same(thrown(() => repository.save({ id: '3', title: 'Очень длинная тема' }), 'Слишком длинная тема не сохраняется.').message, 'Тема не длиннее 10 символов', 'Предел берётся из конструктора.');
      const before = repository.all; repository.save({ id: '4', title: 'Сбой' });
      same([before.length, repository.all.length], [2, 3], 'Список, отданный раньше, не меняется вслед за хранилищем: возвращайте копию.');
      new solution.IssueRepository().save({ id: '1', title: 'я'.repeat(80) });
      class Names extends solution.Repository { problem(item) { return item.name ? null : 'Нужно имя'; } }
      same(thrown(() => new Names().save({ id: '1' }), 'Repository спрашивает problem у наследника.').message, 'Нужно имя', 'Проверку выбирает наследник, а не общий класс.');
    },
    dom: async solution => {
      need(solution, 'textOf', 'bindSearch');
      const { window } = await installBrowser(), { document } = window;
      document.body.innerHTML = '<input type="text"><p>текст</p><input type="search">';
      const field = document.querySelector('[type=search]'), type = value => { field.value = value; field.dispatchEvent(new window.Event('input', { bubbles: true })); };
      const texts = []; document.body.addEventListener('input', event => texts.push(solution.textOf(event))); document.body.addEventListener('click', event => texts.push(solution.textOf(event)));
      const seen = [], stop = solution.bindSearch(document.body, text => seen.push(text));
      type('вход '); type(' сбой'); document.querySelector('p').click(); solution.textOf(new window.Event('input'));
      same([texts, seen], [['вход ', ' сбой', ''], ['вход', 'сбой']], 'textOf отдаёт текст поля как есть, bindSearch — без крайних пробелов. Для абзаца — пустая строка.');
      stop(); type('ещё');
      same(seen.length, 2, 'После отписки ввод никого не беспокоит.');
      document.body.innerHTML = '';
      ok(/[а-яё]/i.test(thrown(() => solution.bindSearch(document.body, () => {}), 'Без поля поиска нужна ошибка: querySelector вернёт null.').message), 'Ошибка объясняет, чего не хватает на странице.');
    },
  }, { ...TYPES, kind: 'compiled', editablePaths: ['solution.ts', 'legacy.ts', 'tsconfig.json'] }),

  'w5-05-ex1': target({
    types: (solution, context) => assertTypes(context, `
      import { DataError, parseIssue, parsePage, type Issue, type Page } from './solution.ts';
      const external: unknown = JSON.parse('{}');
      const issue: Issue = parseIssue(external);
      const issues: Page<Issue> = parsePage(external, parseIssue);
      const names: Page<string> = parsePage(external, value => String(value));
      const error: Error = new DataError('ответ.id', 'строка', 7);
      // @ts-expect-error: Страница заявок не превращается в страницу чисел.
      const numbers: Page<number> = parsePage(external, parseIssue);
    `),
    'no-escape': (solution, context) => assertHonestTypes(context),
    'good-issue': solution => {
      need(solution, 'parseIssue');
      const plain = { id: '1', title: 'Письмо', status: 'OPEN', assignee: null };
      same(solution.parseIssue(frozen({ ...plain, secret: 42 })), plain, 'Верная заявка проходит, неизвестные поля в приложение не попадают.');
      same(solution.parseIssue(frozen({ ...plain, status: 'DONE', assignee: 'Анна', dueDate: '2026-12-31' })), { ...plain, status: 'DONE', assignee: 'Анна', dueDate: '2026-12-31' }, 'Исполнитель и срок сохраняются.');
      ok(!('dueDate' in solution.parseIssue(plain)), 'Нет срока — нет и поля dueDate, даже со значением undefined.');
    },
    'bad-issue': solution => {
      const plain = { id: '1', title: 'Письмо', status: 'OPEN', assignee: null };
      const cases = [
        [null, 'ответ', 'null вместо объекта'], ['текст', 'ответ', 'строка вместо объекта'], [[plain], 'ответ', 'массив вместо объекта'],
        [{ ...plain, id: 7 }, 'ответ.id', 'числовой id'], [{ id: '1', status: 'OPEN', assignee: null }, 'ответ.title', 'нет темы'],
        [{ ...plain, status: 'ARCHIVED' }, 'ответ.status', 'неизвестный статус'], [{ ...plain, status: 'toString' }, 'ответ.status', 'статус toString'],
        [{ id: '1', title: 'Письмо', status: 'OPEN' }, 'ответ.assignee', 'нет поля assignee'], [{ ...plain, assignee: 5 }, 'ответ.assignee', 'числовой исполнитель'],
        [{ ...plain, dueDate: null }, 'ответ.dueDate', 'dueDate со значением null'],
      ];
      for (const [value, path, name] of cases) {
        const error = thrown(() => solution.parseIssue(value), `Вход «${name}» прошёл проверку, а не должен.`);
        ok(error instanceof solution.DataError, `Вход «${name}»: нужна DataError, а получено ${error.name}: ${error.message}.`);
        same(error.path, path, `Вход «${name}»: path называет место ошибки.`);
      }
    },
    page: solution => {
      need(solution, 'parsePage');
      const item = { id: '1', title: 'Письмо', status: 'OPEN', assignee: null };
      same(solution.parsePage(frozen({ items: [item, { ...item, id: '2' }], total: 32, page: 0 }), solution.parseIssue), { items: [item, { ...item, id: '2' }], total: 32 }, 'Страница состоит из проверенных заявок и общего числа.');
      same(solution.parsePage({ items: [], total: 0 }, solution.parseIssue), { items: [], total: 0 }, 'Пустая страница — правильный ответ.');
      const fail = value => thrown(() => solution.parsePage(value, solution.parseIssue), `Ответ ${JSON.stringify(value)} прошёл проверку, а не должен.`).path;
      same([fail({ total: 1 }), fail({ items: {}, total: 1 }), fail({ items: [], total: '1' }), fail({ items: [], total: -1 }), fail(null)], ['ответ.items', 'ответ.items', 'ответ.total', 'ответ.total', 'ответ'], 'Ошибка называет место: items, total или весь ответ.');
      same(fail({ items: [item, { ...item, status: 'NEW' }], total: 2 }), 'ответ.items[1].status', 'Одна неверная заявка отвергает страницу, а путь указывает на неё: передайте parseItem место элемента.');
    },
    reuse: solution => {
      const seen = [], result = solution.parsePage({ items: [5, 7], total: 2 }, (value, path) => { seen.push(path); return value * 2; });
      same([result.items, seen], [[10, 14], ['ответ.items[0]', 'ответ.items[1]']], 'parsePage не знает о заявках: элементы разбирает переданная функция.');
    },
  }, TYPES),

  'w5-workshop-ex1': target({
    types: (solution, context) => assertTypes(context, `
      import { ApiError, createIssueApi, type Fetch, type IssueApi } from './api.ts';
      import { IssueList } from './issue-list.ts';
      import type { Issue, IssuePatch, IssueQuery, ListState, NewIssue, Page, Priority } from './model.ts';
      import { DataError, parseIssue, parsePage } from './parser.ts';
      const issue: Issue = { id: '1', title: 'Вход', description: '', status: 'OPEN', priority: 'LOW', createdAt: '2026-10-01T09:00:00Z' };
      const send: Fetch = async () => new Response('{}');
      const api: IssueApi = createIssueApi(send);
      const page: Promise<Page<Issue>> = api.list({ status: 'OPEN', q: 'вход', page: 1 }, new AbortController().signal);
      const created: Promise<Issue> = api.create({ title: 'Вход', description: '', priority: 'HIGH' });
      const changed: Promise<Issue> = api.change('1', { status: 'DONE' });
      const list = new IssueList(api);
      const states: ListState[] = [list.state, { kind: 'idle' }, { kind: 'loading' }, { kind: 'ready', issues: [issue], total: 1 }, { kind: 'failed', message: 'Нет связи' }];
      const stop: () => void = list.subscribe(state => state.kind.toUpperCase());
      const work: Promise<void>[] = [list.load({}), list.advance('1')];
      const errors: Error[] = [new ApiError('Нет связи', 0), new DataError('ответ', 'объект', null)];
      const parsed: Issue[] = parsePage(null, parseIssue).items;
      // @ts-expect-error: При создании статус не передают.
      const draft: NewIssue = { title: 'Вход', description: '', priority: 'HIGH', status: 'DONE' };
      // @ts-expect-error: Описание менять нельзя: сервер отклонит такой PATCH.
      const patch: IssuePatch = { description: 'Текст' };
      // @ts-expect-error: Срочность — одно из трёх значений.
      const priority: Priority = 'URGENT';
      // @ts-expect-error: Условие по статусу — Status, а не любая строка.
      const query: IssueQuery = { status: 'CLOSED' };
      // @ts-expect-error: У неудачи нет списка.
      const failed: ListState = { kind: 'failed', message: 'Нет связи', issues: [] };
      // @ts-expect-error: Состояние меняют методы, а не внешний код.
      list.state = { kind: 'idle' };
    `),
    'no-escape': (solution, context) => assertHonestTypes(context, FILES),
    'new-status': (solution, context) => assertUnionGuarded(context, 'Status', "'BLOCKED'", 'Добавили в Status значение BLOCKED, и ни одна строка не перестала компилироваться. Опишите переходы таблицей Record<Status, Status>.', { model: 'model.ts', users: FILES.slice(1) }),
    parser: async project => {
      const { DataError, parseIssue, parsePage } = await loadFile(project, 'parser.ts');
      need({ DataError, parseIssue, parsePage }, 'DataError', 'parseIssue', 'parsePage');
      same(parsePage(frozen({ items: [{ ...raw('1'), secret: 1 }], total: 32, size: 10 }), parseIssue), { items: [raw('1')], total: 32 }, 'Верная страница проходит, лишние поля отбрасываются.');
      const place = value => { const error = thrown(() => parsePage(value, parseIssue), `Ответ ${JSON.stringify(value)} прошёл проверку.`); ok(error instanceof DataError, `Нужна DataError, а получено ${error.name}: ${error.message}.`); return error.path; };
      same([place('нет'), place({ items: [raw('1', { priority: 'URGENT' })], total: 1 }), place({ items: [raw('1'), raw('2', { createdAt: 5 })], total: 2 }), place({ items: [], total: null })], ['ответ', 'ответ.items[0].priority', 'ответ.items[1].createdAt', 'ответ.total'], 'path называет место каждой ошибки.');
    },
    requests: async project => {
      const { createIssueApi } = await openApi(project), calls = [];
      const api = createIssueApi(async (url, options = {}) => { calls.push({ url: new URL(url, 'http://localhost'), options }); return reply(options.method ? raw('1') : { items: [raw('1')], total: 1 }); });
      same(await api.list({}), { items: [raw('1')], total: 1 }, 'list возвращает проверенную страницу.');
      const signal = new AbortController().signal; await api.list({ status: 'DONE', q: 'вход & выход', page: 2 }, signal);
      same(calls.map(call => Object.fromEntries(call.url.searchParams)), [{ page: '0', size: '10' }, { page: '2', size: '10', status: 'DONE', q: 'вход & выход' }], 'Незаданные условия в адрес не попадают, size всегда 10.');
      same(calls[1].options.signal, signal, 'signal доходит до запроса.');
      await api.create({ title: 'Вход', description: '', priority: 'HIGH' }); await api.change('a/b', { status: 'DONE' });
      same(calls.slice(2).map(({ url, options }) => [options.method, url.pathname, new Headers(options.headers).get('Content-Type'), JSON.parse(options.body)]), [['POST', '/api/issues', 'application/json', { title: 'Вход', description: '', priority: 'HIGH' }], ['PATCH', '/api/issues/a%2Fb', 'application/json', { status: 'DONE' }]], 'create и change отправляют JSON, id в адресе закодирован.');
    },
    'api-errors': async project => {
      const { ApiError, createIssueApi } = await openApi(project), { DataError } = await loadFile(project, 'parser.ts');
      const fail = async answer => rejected(createIssueApi(answer).list({}), 'Неудачный ответ должен закончиться ошибкой.');
      const refused = await fail(async () => reply({ message: 'Проверьте поля.' }, 400)), gateway = await fail(async () => reply('<html>', 502)), offline = await fail(async () => { throw new TypeError('Failed to fetch'); });
      ok([refused, gateway, offline].every(error => error instanceof ApiError), `Отказ сервера и обрыв связи — это ApiError, а получено: ${[refused, gateway, offline].map(error => error.name).join(', ')}.`);
      same([refused, gateway, offline].map(error => [error.status, error.message]), [[400, 'Проверьте поля.'], [502, 'Сервер ответил 502'], [0, 'Нет связи с сервером']], 'Статус и текст объясняют причину.');
      const wrong = await fail(async () => reply({ items: [raw('1', { status: 'ARCHIVED' })], total: 1 }));
      ok(wrong instanceof DataError && wrong.path === 'ответ.items[0].status', 'Удачный ответ с неверными данными — DataError с местом ошибки: проверяйте тело, прежде чем вернуть.');
      same((await fail(async () => { throw new DOMException('aborted', 'AbortError'); })).name, 'AbortError', 'Отмена выходит без изменений.');
    },
    'list-states': async project => {
      const { list, calls } = await openList(project), seen = [];
      same(list.state, { kind: 'idle' }, 'До загрузки состояние idle.');
      const stop = list.subscribe(state => seen.push(state)), done = list.load({ status: 'OPEN' });
      same([list.state.kind, calls[0].args[0]], ['loading', { status: 'OPEN' }], 'load сразу переходит в loading и передаёт условия в api.list.');
      calls[0].resolve({ items: [raw('1')], total: 7 }); await done;
      const ready = { kind: 'ready', issues: [raw('1')], total: 7 };
      same([list.state, seen], [ready, [{ kind: 'loading' }, ready]], 'Подписчик видит каждое новое состояние.');
      const failed = list.load({}); calls[1].reject(new Error('Нет связи')); await failed.catch(() => { throw new Error('load не должен отклоняться: отказ — это состояние failed.'); });
      same(list.state, { kind: 'failed', message: 'Нет связи' }, 'Отказ становится состоянием с текстом.');
      stop(); const last = list.load({}); calls[2].resolve({ items: [], total: 0 }); await last;
      same([seen.length, list.state.kind], [4, 'ready'], 'После отписки слушатель молчит, а список работает.');
    },
    'list-latest': async project => {
      const { list, calls } = await openList(project), first = list.load({ q: 'старый' }), second = list.load({ q: 'новый' });
      ok(calls[0].args[1]?.aborted && !calls[1].args[1].aborted, 'Новая загрузка отменяет прежнюю: передайте signal вторым параметром api.list.');
      calls[1].resolve({ items: [raw('2')], total: 1 }); await second; calls[0].resolve({ items: [raw('1')], total: 1 }); await first;
      same(list.state.issues.map(issue => issue.id), ['2'], 'Опоздавший ответ не затирает новый.');
      const third = list.load({}), fourth = list.load({}); calls[2].reject(new DOMException('aborted', 'AbortError')); await third; await tick();
      same(list.state, { kind: 'loading' }, 'Отмена прежней загрузки — не ошибка.');
      calls[3].resolve({ items: [], total: 0 }); await fourth;
    },
    advance: async project => {
      const { list, calls } = await loaded(project, [raw('1'), raw('2', { status: 'DONE' })]), done = list.advance('2');
      same(calls[1].args, ['2', { status: 'OPEN' }], 'После DONE следует OPEN: уходит change(id, { status }).');
      same(list.state.issues[1].status, 'DONE', 'До ответа сервера статус прежний.');
      calls[1].resolve(raw('2', { status: 'OPEN', title: 'Тему изменил коллега' })); await done;
      same(list.state, { kind: 'ready', issues: [raw('1'), raw('2', { status: 'OPEN', title: 'Тему изменил коллега' })], total: 2 }, 'Одна заявка заменяется ответом сервера.');
      const refused = list.advance('1'); calls[2].reject(new Error('Заявку удалили'));
      same((await rejected(refused, 'Отказ смены статуса сообщают тому, кто её вызвал: advance отклоняется.')).message, 'Заявку удалили', 'Наружу выходит исходная ошибка.');
      same([list.state.kind, list.state.issues[0].status], ['ready', 'OPEN'], 'Список при этом остаётся на месте.');
      await list.advance('9');
      same(calls.length, 3, 'Для неизвестной заявки запрос не нужен.');
    },
    'tests-accept': listSuite.accepts,
    'tests-late': listSuite.catches('опоздавший ответ не затирает новый.', 'issue-list.ts', "if (!signal.aborted) this.#show({ kind: 'ready'", "this.#show({ kind: 'ready'"),
    'tests-failure': listSuite.catches('отказ загрузки показывает текст ошибки.', 'issue-list.ts', "{ kind: 'failed', message: error instanceof Error ? error.message : 'Неизвестная ошибка' }", "{ kind: 'ready', issues: [], total: 0 }"),
    'tests-advance': listSuite.catches('смена статуса заменяет только выбранную заявку.', 'issue-list.ts', 'item.id === id ? changed : item', 'changed'),
  }, { file: 'issue-list.ts', kind: 'project', editablePaths: [...FILES, 'issue-list.test.ts'], timeoutMs: 60000 }),
};
