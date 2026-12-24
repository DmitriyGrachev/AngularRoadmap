import { need, ok, same, tick } from './define.mjs';
import { component, emitted, host, members, render, sourceOf, testing } from './render.mjs';

const people = Object.freeze([{ id: 'p1', name: 'Анна' }, { id: 'p2', name: 'Борис' }]);
const days = Object.freeze([{ name: 'Пн', count: 4 }, { name: 'Вт', count: 7 }]);
/** Replaces the browser's ResizeObserver: jsdom has no layout, so the check itself reports a new width. */
function observers() {
  const active = new Set();
  globalThis.ResizeObserver = class {
    targets = new Set();
    constructor(callback) { this.callback = callback; }
    observe(element) { this.targets.add(element); active.add(this); }
    unobserve(element) { this.targets.delete(element); if (!this.targets.size) active.delete(this); }
    disconnect() { this.targets.clear(); active.delete(this); }
  };
  return {
    active,
    widen(element, clientWidth) { Object.defineProperty(element, 'clientWidth', { value: clientWidth, configurable: true }); for (const item of active) if (item.targets.has(element)) item.callback([{ target: element, contentRect: { width: clientWidth } }], item); },
  };
}
/** How many listeners of the page an action leaves behind. */
async function listenersAfter(type, action) {
  let count = 0; const targets = [document, window, document.body], own = targets.map(item => [item.addEventListener, item.removeEventListener]);
  targets.forEach((item, index) => {
    item.addEventListener = function (name, ...rest) { if (name === type) count++; return own[index][0].call(this, name, ...rest); };
    item.removeEventListener = function (name, ...rest) { if (name === type) count--; return own[index][1].call(this, name, ...rest); };
  });
  try { await action(); } finally { for (const item of targets) { delete item.addEventListener; delete item.removeEventListener; } }
  return count + 1; // the element that existed before the action takes its own listener away
}
const chartOf = (solution, view) => {
  const chart = solution.getInstanceByDom(view.find('.chart'));
  ok(chart, 'Внутри .chart нет графика. Создайте его через init(элемент), когда элемент уже отрисован.');
  return chart;
};
const heights = view => view.all('.chart rect').map(bar => bar.nextElementSibling.textContent);

/** Signals written inside effect(): such an effect copies state instead of telling the outside world about it. */
async function writesInEffects(context, file) {
  const ts = (await import('typescript')).default, found = [];
  const tree = ts.createSourceFile(file, await sourceOf(context, file), ts.ScriptTarget.Latest, true);
  const visit = (node, inside) => {
    const effect = inside || (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && /^(effect|afterRenderEffect)$/.test(node.expression.text));
    if (inside && ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && /^(set|update)$/.test(node.expression.name.text)) found.push(node.expression.getText());
    ts.forEachChild(node, child => visit(child, effect));
  };
  visit(tree, false);
  return found;
}
/** The notes page in a browser with the given draft; every write of the draft is recorded. */
async function notesPage(solution, draft = '') {
  localStorage.clear(); if (draft) localStorage.setItem(solution.DRAFT_KEY, draft);
  const view = await render(solution.NotesPage), writes = [], setItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) { if (key === solution.DRAFT_KEY) writes.push(value); return setItem.call(this, key, value); };
  return { view, writes, restore: () => { Storage.prototype.setItem = setItem; } };
}
const cities = Object.freeze([{ id: 'a', name: 'Ёлкино', size: 100 }, { id: 'b', name: 'Яр', size: 9 }, { id: 'c', name: 'Дубна', size: 12 }].map(Object.freeze));
const CITY_COLUMNS = [{ key: 'name', title: 'Город', value: city => city.name }, { key: 'size', title: 'Размер', value: city => city.size }, { key: 'go', title: 'Путь' }];
const table = (solution, rows = cities) => host('<data-table [rows]="rows()" [columns]="columns"><ng-template cellFor="go" let-city><a href="#">в {{ city.name }}</a></ng-template></data-table>', { imports: [solution.DataTable, solution.CellFor], fields: { rows: () => rows, columns: CITY_COLUMNS } });
const tabs = (solution, selected) => host('<tab-group label="Списки" [(selected)]="selected"><ng-template tab="Первая"><i>раз</i></ng-template><ng-template tab="Вторая"><i>два</i></ng-template><ng-template tab="Третья"><i>три</i></ng-template></tab-group>', { imports: [solution.TabGroup, solution.Tab], fields: { selected } });
const ACTIONS = Object.freeze([{ id: 'copy', title: 'Копия', disabled: true }, { id: 'edit', title: 'Правка' }, { id: 'send', title: 'Отправить' }]);
const focused = () => document.activeElement?.textContent.trim();
const NOW = Date.parse('2026-12-24T10:00:00Z'), before = minutes => new Date(NOW - minutes * 60_000).toISOString();
const LINE = Object.freeze({ title: 'Письмо', createdAt: before(5), comments: 3, hours: 7.25, urgent: false });
/** The component as a Russian page shows it. */
async function line(solution, change = {}) {
  const [{ registerLocaleData }, { default: ru }, { core }] = await Promise.all([import('@angular/common'), import('@angular/common/locales/ru'), testing()]);
  registerLocaleData(ru);
  return render(solution.IssueLine, { inputs: { issue: { ...LINE, ...change }, now: NOW }, providers: [{ provide: core.LOCALE_ID, useValue: 'ru' }] });
}

export const week07 = {
  'w7-01-ex1': component({
    slots: async solution => {
      need(solution, 'AppPanel', 'DataList');
      const view = await host('<app-panel><button panel-actions>Очистить</button><p>Текст</p><h2 panel-title>Заявки</h2></app-panel>', { imports: [solution.AppPanel] });
      same([view.texts('header h2'), view.texts('header [panel-actions]'), view.texts('.panel-body')], [['Заявки'], ['Очистить'], ['Текст']], 'Каждый кусок попадает на своё место независимо от порядка: <ng-content select="[panel-title]" />, select="[panel-actions]" и <ng-content /> без select для остального.');
    },
    fallback: async solution => {
      const view = await host('<app-panel>Текст</app-panel>', { imports: [solution.AppPanel] });
      same([view.texts('header h2'), view.texts('.panel-body')], [['Без названия'], ['Текст']], 'Запасной заголовок пишут внутри <ng-content select="…">…</ng-content>.');
    },
    collapse: async solution => {
      const { core } = await testing(), hidden = core.signal(false);
      const view = await host('<app-panel [(collapsed)]="hidden"><p>Текст</p></app-panel>', { imports: [solution.AppPanel], fields: { hidden } });
      const state = () => [view.texts('.toggle'), view.find('.toggle').getAttribute('aria-expanded'), view.all('.panel-body').length];
      same(state(), [['Свернуть'], 'true', 1], 'Развёрнутая панель показывает содержимое и предлагает свернуть.');
      await view.click('.toggle');
      same([state(), hidden()], [[['Развернуть'], 'false', 0], true], 'Нажатие убирает .panel-body из DOM и сообщает родителю: collapsed — это model().');
      hidden.set(false); await view.stable();
      same(state(), [['Свернуть'], 'true', 1], 'Родитель тоже может развернуть панель, и содержимое возвращается.');
    },
    row: async solution => {
      const { core } = await testing(), items = core.signal(people);
      const view = await host('<data-list [items]="items()"><ng-template #row let-person let-index="index"><b>{{ index }}</b> {{ person.name }}</ng-template></data-list>', { imports: [solution.DataList], fields: { items } });
      same(view.texts('li'), ['0 Анна', '1 Борис'], 'В каждом li — шаблон #row с контекстом { $implicit: item, index: $index }.');
      const [first] = view.all('li'); items.set([{ id: 'p3', name: 'Вера' }, ...people]); await view.stable();
      same([view.texts('li'), view.all('li')[1] === first], [['0 Вера', '1 Анна', '2 Борис'], true], 'Новый элемент добавляет строку, а прежние остаются в DOM: track item.id.');
    },
    'any-type': async solution => {
      const view = await host('<data-list [items]="items"><ng-template #row let-book><i>{{ book.title }}</i></ng-template></data-list>', { imports: [solution.DataList], fields: { items: [{ id: '1', title: 'Сети' }] } });
      same(view.texts('li i'), ['Сети'], 'Список ничего не знает о полях элемента: всё, кроме id, показывает шаблон родителя.');
    },
    empty: async solution => {
      const own = await host('<data-list [items]="[]"><ng-template #row let-x>{{ x }}</ng-template><ng-template #empty>Никого нет</ng-template></data-list>', { imports: [solution.DataList] });
      same([own.text('data-list'), own.all('ul').length], ['Никого нет', 0], 'Без элементов виден шаблон #empty вместо ul.');
      const plain = await host('<data-list [items]="[]"><ng-template #row let-x>{{ x }}</ng-template></data-list>', { imports: [solution.DataList] });
      ok(plain.all('p.empty').length === 1 && plain.text('p.empty') === 'Пусто', 'Шаблон #empty необязателен: contentChild(\'empty\') без required, запасной вариант — <p class="empty">Пусто</p>.');
    },
  }, 'data-list.ts', ['app-panel.ts', 'data-list.ts']),

  'w7-02-ex1': component({
    create: async solution => {
      const view = await render(solution.ChartView, { inputs: { points: days, label: 'Новые заявки' } });
      chartOf(solution, view);
      same([heights(view), view.text('.chart').includes('TODO')], [['4', '7'], false], 'График показывает по столбцу на каждую точку.');
      same([view.find('.chart').getAttribute('role'), view.find('.chart').getAttribute('aria-label')], ['img', 'Новые заявки'], 'Рисунок назван для тех, кто его не видит: role="img" и aria-label.');
    },
    update: async solution => {
      const view = await render(solution.ChartView, { inputs: { points: days, label: 'Новые заявки' } }), chart = chartOf(solution, view);
      await view.set({ points: [{ name: 'Ср', count: 3 }] });
      same(heights(view), ['3'], 'Новые points должны дойти до графика: прочитайте this.points() внутри afterRenderEffect.');
      ok(solution.getInstanceByDom(view.find('.chart')) === chart, 'График создаётся один раз. Новые данные передаёт setOption, а не новый init.');
    },
    picked: async solution => {
      const view = await render(solution.ChartView, { inputs: { points: days, label: 'Новые заявки' } }), picks = emitted(view, 'picked');
      chartOf(solution, view);
      const click = index => view.all('.chart rect')[index].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      click(1);
      same(picks, [{ name: 'Вт', count: 7 }], 'Нажатие на столбец отправляет точку, а не её номер.');
      await view.set({ points: [{ name: 'Ср', count: 3 }] }); click(0);
      same(picks.slice(1), [{ name: 'Ср', count: 3 }], 'После смены данных нажатие находит точку в текущих points и срабатывает один раз.');
    },
    resize: async solution => {
      const watch = observers(), view = await render(solution.ChartView, { inputs: { points: days, label: 'Новые заявки' } });
      chartOf(solution, view); watch.widen(view.find('.chart'), 640);
      same(view.find('.chart svg').getAttribute('width'), '640', 'Элемент стал шире, а график нет: new ResizeObserver(() => chart.resize()).observe(элемент).');
    },
    dispose: async solution => {
      const watch = observers(), { core } = await testing(), shown = core.signal(true);
      const view = await host('@if (shown()) { <chart-view [points]="points" label="Новые заявки" /> }', { imports: [solution.ChartView], fields: { shown, points: days } });
      chartOf(solution, view);
      for (const value of [false, true, false]) { shown.set(value); await view.stable(); }
      same(solution.liveCharts(), 0, 'Компонент удалили, а график жив: вызовите chart.dispose() в DestroyRef.onDestroy.');
      same(watch.active.size, 0, 'Компонент удалили, а наблюдатель следит дальше: вызовите observer.disconnect().');
    },
  }, 'chart-view.ts', ['chart-view.ts'], { library: ['mini-chart.ts'] }),

  'w7-03-ex1': component({
    confirm: async solution => {
      need(solution, 'ConfirmClick', 'ClickOutside', 'HasRole');
      const asked = [], done = []; let answer = false;
      globalThis.confirm = window.confirm = question => { asked.push(question); return answer; };
      const view = await host('<button confirmClick="Закрыть?" (confirmed)="done.push(1)">Закрыть</button>', { imports: [solution.ConfirmClick], fields: { done } });
      await view.click('button');
      same([asked, done.length], [['Закрыть?'], 0], 'Нажатие задаёт вопрос через confirm(). При отказе события нет.');
      answer = true; await view.click('button');
      same(done.length, 1, 'После согласия приходит событие confirmed.');
    },
    'default-question': async solution => {
      const asked = [];
      globalThis.confirm = window.confirm = question => { asked.push(question); return true; };
      const view = await host('<button confirmClick>Удалить</button>', { imports: [solution.ConfirmClick] });
      await view.click('button');
      same(asked, ['Вы уверены?'], 'Атрибут без значения передаёт пустую строку: замените её вопросом «Вы уверены?».');
    },
    outside: async solution => {
      const { core } = await testing(), shown = core.signal(true), seen = [];
      const view = await host('<button id="other">Другая</button>@if (shown()) { <div id="box" (clickOutside)="seen.push(1)"><p><b>Текст</b></p></div> }', { imports: [solution.ClickOutside], fields: { shown, seen } });
      await view.click('#box'); await view.click('#box b');
      same(seen.length, 0, 'Нажатие по элементу и его содержимому не считается: element.contains(event.target).');
      await view.click('#other');
      same(seen.length, 1, "Нажатие в другом месте страницы отправляет событие: host: { '(document:click)': … }.");
      const left = await listenersAfter('click', async () => { shown.set(false); await view.stable(); shown.set(true); await view.stable(); shown.set(false); await view.stable(); });
      same(left, 0, 'Элемент удалён, а слушатель документа остался. Слушатель из host Angular снимает сам, addEventListener — нет.');
    },
    role: async solution => {
      solution.currentRole.set('USER');
      const view = await host(`<p *hasRole="'ADMIN'">Удалить</p><i *hasRole="'USER'">Комментировать</i>`, { imports: [solution.HasRole] });
      same([view.texts('p'), view.texts('i')], [[], ['Комментировать']], 'Виден только элемент для текущей роли: place.createEmbeddedView(template).');
      solution.currentRole.set('ADMIN'); await view.stable();
      same([view.texts('p'), view.texts('i')], [['Удалить'], []], 'Роль сменилась, и страница тоже: прочитайте currentRole() внутри effect, прежний вид уберите через place.clear().');
    },
    otherwise: async solution => {
      solution.currentRole.set('USER');
      const view = await host(`<p *hasRole="'ADMIN'; else denied">Удалить</p><ng-template #denied><em>Нельзя</em></ng-template>`, { imports: [solution.HasRole] });
      same([view.texts('p'), view.texts('em')], [[], ['Нельзя']], 'Без нужной роли виден образец из else: это вход hasRoleElse.');
      solution.currentRole.set('ADMIN'); await view.stable();
      same([view.texts('p'), view.texts('em')], [['Удалить'], []], 'После смены роли образец из else исчезает.');
      solution.currentRole.set('USER');
    },
  }, 'has-role.ts', ['confirm-click.ts', 'click-outside.ts', 'has-role.ts'], { library: ['session.ts'] }),

  'w7-04-ex1': component({
    plural: solution => {
      need(solution, 'PluralPipe', 'TimeAgoPipe', 'IssueLine');
      const pipe = new solution.PluralPipe();
      same([1, 2, 5, 11, 21, 104, 0].map(count => pipe.transform(count, 'заявка', 'заявки', 'заявок')), ['1 заявка', '2 заявки', '5 заявок', '11 заявок', '21 заявка', '104 заявки', '0 заявок'], 'Форму выбирает new Intl.PluralRules(\'ru\').select(число): one, few или many.');
    },
    ago: solution => {
      const pipe = new solution.TimeAgoPipe(), show = minutes => pipe.transform(before(minutes), NOW);
      same([show(.9), show(-30)], ['только что', 'только что'], 'Меньше минуты и время «из будущего» — «только что».');
      same([show(1), show(5.9), show(59.9)], ['1 минуту назад', '5 минут назад', '59 минут назад'], 'Меньше часа — минуты, неполная минута отбрасывается.');
      same([show(60), show(200), show(1439)], ['1 час назад', '3 часа назад', '23 часа назад'], 'Меньше суток — часы, неполный час отбрасывается.');
      same(pipe.transform('2026-12-20T10:00:00Z', NOW), '20.12.2026', 'Раньше суток — дата: new Intl.DateTimeFormat(\'ru\').');
    },
    line: async solution => {
      const view = await line(solution);
      same([view.text('time'), view.text('.comments'), view.text('.hours')], ['5 минут назад', '3 комментария', '7,3 ч'], 'Подписи собирают три pipes: timeAgo, plural и number.');
      const moment = new Date(before(5)), two = value => String(value).padStart(2, '0');
      same(view.find('time').title, `${moment.getDate()} декабря 2026, ${two(moment.getHours())}:${two(moment.getMinutes())}`, "Полная дата — в title: [title]=\"issue().createdAt | date:'d MMMM y, HH:mm'\".");
    },
    clock: async solution => {
      const view = await line(solution);
      await view.set({ now: NOW + 10 * 60_000 });
      same(view.text('time'), '15 минут назад', 'Время пришло новое, а подпись прежняя: передайте now() аргументом pipe.');
    },
    boundaries: async solution => {
      const { styles, encapsulation } = solution.IssueLine.ɵcmp, css = styles.join('\n');
      ok(encapsulation === 0 && !/ng-deep/.test(css), 'Границы стилей остаются на месте: без ViewEncapsulation.None и ::ng-deep.');
      ok(/h3[^{]*\{[^}]*color:\s*var\(--line-accent,\s*#1f7a5a\)/.test(css), 'Цвет заголовка приходит снаружи: color: var(--line-accent, #1f7a5a).');
    },
    host: async solution => {
      const { core } = await testing(), issue = core.signal({ ...LINE }), definition = solution.IssueLine.ɵcmp;
      // jsdom does not resolve var(): the check sees the fallback, as on a page that sets no variable.
      definition.styles = definition.styles.map(css => css.replace(/var\(--[\w-]+,\s*([^()]+)\)/g, '$1'));
      // A real <issue-line> tag: TestBed itself would put the component on a div, which is a block anyway.
      const view = await host('<issue-line [issue]="issue()" [now]="now" />', { imports: [solution.IssueLine], fields: { issue, now: NOW } }), element = view.find('issue-line');
      const border = () => { const { borderLeftWidth, borderLeftStyle, borderLeftColor } = getComputedStyle(element); return [borderLeftWidth, borderLeftStyle, borderLeftColor].join(' '); };
      same(getComputedStyle(element).display, 'block', 'Собственный элемент компонента по умолчанию строчный. Опишите его через :host { display: block; }.');
      ok(!element.classList.contains('urgent'), 'У обычной заявки класса urgent нет.');
      const calm = border(); issue.set({ ...LINE, urgent: true }); await view.stable();
      ok(element.classList.contains('urgent'), "Класс самого элемента задаёт host: { '[class.urgent]': 'issue().urgent' }.");
      ok(border() !== calm, `Рамка слева у срочной и обычной заявки одинакова (${calm}). Опишите правило :host(.urgent).`);
    },
  }, 'issue-line.ts', ['plural-pipe.ts', 'time-ago-pipe.ts', 'issue-line.ts', 'issue-line.scss']),

  'w7-05-ex1': component({
    status: async solution => {
      need(solution, 'NotesPage');
      const { view, restore } = await notesPage(solution); restore();
      await view.type('textarea', 'Купить хлеб'); await view.click('.add');
      same([view.text('.status'), view.find('textarea').value], ['Сохраняем…', ''], 'Сразу после нажатия поле очищено и видно «Сохраняем…».');
      await tick(480); await view.stable();
      same(view.text('.status'), 'Сохранено', 'Ответ пришёл, а экран об этом не знает: после await обычное поле никто не перечитывает. Нужен signal.');
      same(view.texts('note-list li'), ['Купить хлеб'], 'Заметка сохранена, но списка с ней на экране нет: OnPush сравнивает массив по ссылке, а push её не меняет.');
    },
    left: async solution => {
      const { view, restore } = await notesPage(solution); restore();
      await view.type('textarea', '0123456789');
      same(view.text('.left'), 'Осталось знаков: 130', 'Обычное поле вычислено один раз, при создании. Формулу, которая следит за text, описывает computed.');
    },
    draft: async solution => {
      const { view, writes, restore } = await notesPage(solution, 'начатая мысль');
      try {
        same(view.find('textarea').value, 'начатая мысль', 'Черновик из localStorage возвращается при открытии: это начальное значение text.');
        await view.type('textarea', 'начатая мысль и ещё');
        same(localStorage.getItem(solution.DRAFT_KEY), 'начатая мысль и ещё', 'Изменённый текст попадает в localStorage: effect(() => localStorage.setItem(DRAFT_KEY, this.text())).');
        await view.click('.add'); const before = writes.length; await tick(480); await view.stable();
        same(writes.length - before, 0, 'Черновик записан ещё раз, хотя текст не менялся: в этом effect прочитано лишнее. Каждому внешнему действию — свой effect.');
      } finally { restore(); }
    },
    title: async solution => {
      const { view, restore } = await notesPage(solution); restore();
      same(document.title, 'Заметки (0)', 'Заголовок вкладки — внешний мир: его обновляет effect, который читает notes().');
      await view.type('textarea', 'Первая'); await view.click('.add'); await tick(480); await view.stable();
      same(document.title, 'Заметки (1)', 'После добавления число в заголовке вкладки меняется.');
    },
    rules: async (solution, context) => {
      ok(solution.NotesPage.ɵcmp.onPush, 'У NotesPage должен стоять changeDetection: ChangeDetectionStrategy.OnPush.');
      const { view, restore } = await notesPage(solution); restore();
      const plain = ['text', 'notes', 'status'].filter(name => typeof view.component[name]?.set !== 'function');
      ok(!plain.length, `Не signal: ${plain.join(', ')}. Обычное поле обновится на экране, только если рядом случайно изменится какой-нибудь signal.`);
      const writes = await writesInEffects(context, 'notes-page.ts');
      ok(!writes.length, `effect записывает в signal (${writes.join(', ')}). Производное значение считает computed.`);
      ok(!/ChangeDetectorRef|markForCheck|detectChanges/.test(await sourceOf(context, 'notes-page.ts')), 'Обновлять экран вручную не нужно: достаточно signals.');
    },
  }, 'notes-page.ts', ['notes-page.ts'], { library: ['notes.ts'] }),

  'w7-workshop-ex1': component({
    'table-cells': async solution => {
      need(solution, 'DataTable', 'TabGroup', 'MenuButton', 'IssueScreen');
      const view = await table(solution);
      same(view.texts('thead th'), ['Город', 'Размер', 'Путь'], 'Заголовки — title колонок по порядку.');
      same([view.all('tbody tr').map(row => [...row.children].map(cell => cell.textContent.trim())), view.all('tbody a').length], [[['Ёлкино', '100', 'в Ёлкино'], ['Яр', '9', 'в Яр'], ['Дубна', '12', 'в Дубна']], 3], 'Ячейка показывает value(row), а если есть образец cellFor с ключом колонки — его.');
      const empty = await table(solution, []);
      same([empty.texts('tbody tr'), Number(empty.find('td.empty').getAttribute('colspan'))], [['Нет данных'], 3], 'Без строк — одна ячейка .empty на все колонки.');
    },
    'table-sort': async solution => {
      const view = await table(solution), order = () => view.all('tbody tr').map(row => row.children[0].textContent.trim()), marks = () => view.all('th').map(cell => cell.getAttribute('aria-sort'));
      same([marks(), view.all('th button').length], [['none', 'none', null], 2], 'Сортируются колонки с value: кнопка в th и aria-sort="none". У остальных нет ни того ни другого.');
      await view.click('th:nth-child(1) button');
      same([order(), marks()], [['Дубна', 'Ёлкино', 'Яр'], ['ascending', 'none', null]], 'Первое нажатие — по возрастанию. Для русских строк нужен localeCompare(…, "ru"): иначе «Ё» окажется раньше «Д».');
      await view.click('th:nth-child(1) button');
      same([order(), marks()[0]], [['Яр', 'Ёлкино', 'Дубна'], 'descending'], 'Второе нажатие — по убыванию.');
      await view.click('th:nth-child(1) button');
      same([order(), marks()[0]], [['Ёлкино', 'Яр', 'Дубна'], 'none'], 'Третье нажатие возвращает исходный порядок. Он сохранился, если rows не сортировали на месте.');
      await view.click('th:nth-child(2) button');
      same([order(), marks()], [['Яр', 'Дубна', 'Ёлкино'], ['none', 'ascending', null]], 'Числа сравниваются как числа: 9, 12, 100.');
    },
    tabs: async solution => {
      const { core } = await testing(), selected = core.signal(0), view = await tabs(solution, selected);
      const state = () => [view.all('[role=tab]').map(tab => tab.getAttribute('aria-selected')), view.all('[role=tab]').map(tab => tab.tabIndex), view.texts('[role=tabpanel] i')];
      same([view.find('[role=tablist]').getAttribute('aria-label'), view.texts('[role=tab]')], ['Списки', ['Первая', 'Вторая', 'Третья']], 'Набор вкладок назван через label, надписи берутся из меток tab.');
      same(state(), [['true', 'false', 'false'], [0, -1, -1], ['раз']], 'Выбрана первая вкладка, и на странице есть содержимое только её.');
      await view.click(view.all('[role=tab]')[1]);
      same([state(), selected()], [[['false', 'true', 'false'], [-1, 0, -1], ['два']], 1], 'Нажатие выбирает вкладку и сообщает родителю: selected — это model(0).');
      selected.set(2); await view.stable();
      same(state()[2], ['три'], 'Родитель тоже может выбрать вкладку.');
    },
    'tabs-keys': async solution => {
      const { core } = await testing(), selected = core.signal(0), view = await tabs(solution, selected), press = async key => { await view.key(document.activeElement, key); return [selected(), focused()]; };
      view.all('[role=tab]')[0].focus();
      same(await press('ArrowRight'), [1, 'Вторая'], 'Стрелка вправо выбирает следующую вкладку и переносит на неё фокус.');
      same(await press('End'), [2, 'Третья'], 'End — к последней вкладке.');
      same(await press('ArrowRight'), [0, 'Первая'], 'После последней — снова первая.');
      same(await press('ArrowLeft'), [2, 'Третья'], 'Перед первой — последняя.');
      same(await press('Home'), [0, 'Первая'], 'Home — к первой вкладке.');
    },
    menu: async solution => {
      const view = await render(solution.MenuButton, { inputs: { label: 'Действия', items: ACTIONS } }), picks = emitted(view, 'picked'), opener = view.find('[aria-haspopup=menu]');
      same([opener.textContent.trim(), opener.getAttribute('aria-expanded'), view.all('[role=menu]').length], ['Действия', 'false', 0], 'Закрытого меню нет на странице, а кнопка сообщает aria-expanded="false".');
      await view.click(opener);
      same([opener.getAttribute('aria-expanded'), view.texts('[role=menuitem]'), view.all('[role=menuitem]').map(item => item.disabled)], ['true', ['Копия', 'Правка', 'Отправить'], [true, false, false]], 'Открытое меню показывает действия, выключенные тоже видны.');
      same(focused(), 'Правка', 'Фокус встаёт на первое доступное действие. Кнопок ещё нет в момент нажатия: нужен afterNextRender.');
      await view.click(view.all('[role=menuitem]')[2]);
      same([picks, view.all('[role=menu]').length, document.activeElement === opener], [['send'], 0, true], 'Выбор отправляет id, закрывает меню и возвращает фокус на кнопку.');
    },
    'menu-close': async solution => {
      const view = await render(solution.MenuButton, { inputs: { label: 'Действия', items: ACTIONS } }), picks = emitted(view, 'picked'), opener = view.find('[aria-haspopup=menu]');
      await view.click(opener); await view.key(document.activeElement, 'ArrowDown');
      same(focused(), 'Отправить', 'Стрелка вниз — к следующему доступному действию.');
      await view.key(document.activeElement, 'ArrowDown');
      same(focused(), 'Правка', 'После последнего — первое доступное: выключенные пропускаются.');
      await view.key(document.activeElement, 'Escape');
      same([view.all('[role=menu]').length, document.activeElement === opener], [0, true], 'Escape закрывает меню и возвращает фокус.');
      await view.click(opener); document.body.click(); await view.stable();
      same([view.all('[role=menu]').length, picks], [0, []], 'Нажатие снаружи закрывает меню, ничего не выбирая.');
    },
    screen: async solution => {
      const view = await render(solution.IssueScreen), before = members(view.component, 'issues').issues();
      const act = async (row, title) => { await view.click(view.all('tbody tr')[row].querySelector('[aria-haspopup=menu]')); await view.click(view.all('[role=menuitem]').find(item => item.textContent.trim() === title) ?? '[role=menuitem]'); };
      same([view.texts('[role=tab]'), view.texts('thead th'), view.texts('tbody td:first-child')], [['Открытые · 3', 'Все · 5'], ['Тема', 'Статус', 'Часы', 'Действия'], ['Не приходит письмо', 'Долго открывается отчёт', 'Фильтр забывает выбор']], 'Первая вкладка показывает открытые заявки.');
      await act(0, 'Закрыть');
      same([view.texts('[role=tab]'), view.all('tbody tr').length, view.text('.message')], [['Открытые · 2', 'Все · 5'], 2, 'ISS-001 закрыта'], 'Закрытая заявка уходит из открытых, счётчик и сообщение меняются.');
      same([before[0].open, view.component.issues()[1] === before[1]], [true, true], 'Меняется копия одной заявки.');
      await view.click(view.all('[role=tab]')[1]);
      same([view.all('tbody tr').length, view.text('tbody tr td:nth-child(2)')], [5, 'закрыта'], 'Вторая вкладка показывает все заявки.');
      await act(0, 'Удалить');
      same([view.texts('[role=tab]'), view.text('.message')], [['Открытые · 2', 'Все · 4'], 'ISS-001 удалена'], 'Закрытую заявку можно удалить.');
      await view.click(view.all('tbody tr')[1].querySelector('[aria-haspopup=menu]'));
      same(view.all('[role=menuitem]').map(item => [item.textContent.trim(), item.disabled]), [['Закрыть', false], ['Удалить', true]], 'У открытой заявки «Удалить» выключено.');
    },
  }, 'issue-screen.ts', ['data-table.ts', 'tab-group.ts', 'menu-button.ts', 'issue-screen.ts'], { library: ['markers.ts'] }),
};
