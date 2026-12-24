import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { need, ok, same, tick } from './define.mjs';
import { component, emitted, render, sourceOf, visit } from './render.mjs';
import { server } from './server.mjs';
import { specSuite } from './suites.mjs';

/** The person clicks, waits for a window to open or to go away, and looks again. Windows live outside the component, right in body. */
const settle = async (view, ms = 30) => { await tick(ms); await view.stable(); };
const inBody = selector => document.querySelector(selector);

const POINTS = Object.entries({ '': 0, sm: 576, md: 768, lg: 992, xl: 1200, xxl: 1400 });
/** The class of a Bootstrap family that works at this window width: the widest breakpoint already reached wins. */
const active = (element, family, width) => POINTS.filter(([, from]) => from <= width).map(([name]) => [...element.classList].map(item => item.match(`^${family}${name ? `-${name}` : ''}(?:-(\\d+|auto))?$`)).find(Boolean)).filter(Boolean).at(-1);
/** How many of the 12 parts of its row a block takes at this width. Without the grid around it a block takes everything. */
function parts(block, width) {
  const row = block.parentElement;
  if (!row?.classList.contains('row')) return 12;
  const own = active(block, 'col', width); if (own) return own[1] ? Number(own[1]) : 'поровну';
  const common = active(row, 'row-cols', width); return common ? 12 / Number(common[1]) : 12;
}
/** The nearest ancestor that is a direct child of a row, or the element itself. */
const cell = element => { let block = element; while (block.parentElement && !block.parentElement.classList.contains('row')) block = block.parentElement; return block.parentElement ? block : element; };

/** The board and its window. */
async function board(solution) {
  need(solution, 'IssueBoard'); const view = await render(solution.IssueBoard);
  return Object.assign(view, {
    change: async (id = 0) => { await view.click(view.all('.issue button')[id]); await settle(view); },
    modal: () => inBody('ngb-modal-window'),
    press: async label => { const button = [...document.querySelectorAll('ngb-modal-window button')].find(item => (item.getAttribute('aria-label') ?? item.textContent).trim() === label); if (!button) throw new Error(`В окне нет кнопки «${label}».`); await view.click(button); await settle(view); },
  });
}

/** Material on the page: `find(Harness, filter)` looks both inside the component and in the windows over it. */
async function withMaterial(view) {
  // jsdom has no layout, and the CDK gives focus only to elements that take up some place.
  Element.prototype.getClientRects = function () { return this.isConnected ? [{}] : []; };
  const { TestbedHarnessEnvironment } = await import('@angular/cdk/testing/testbed'), loader = TestbedHarnessEnvironment.documentRootLoader(view.fixture);
  return Object.assign(view, { loader, harness: (type, filter = {}) => loader.getHarnessOrNull(type.with(filter)), harnesses: (type, filter = {}) => loader.getAllHarnesses(type.with(filter)) });
}
/** The issue form of the lesson about Material fields, with the settings from its preview. */
async function materialForm(solution) {
  need(solution, 'IssueForm', 'provideIcons');
  const [{ MAT_FORM_FIELD_DEFAULT_OPTIONS }, { MatFormFieldHarness }, { MatSelectHarness }] = await Promise.all([import('@angular/material/form-field'), import('@angular/material/form-field/testing'), import('@angular/material/select/testing')]);
  const view = await withMaterial(await render(solution.IssueForm, { providers: [solution.provideIcons(), { provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { appearance: 'outline' } }] })), saved = emitted(view, 'saved');
  const field = async label => { const found = await view.harness(MatFormFieldHarness, { floatingLabelText: label }); if (!found) throw new Error(`Нет поля Material с подписью «${label}»: <mat-form-field> и <mat-label>.`); return found; };
  return Object.assign(view, {
    saved, field, errors: async label => (await field(label)).getTextErrors(), hints: async label => (await field(label)).getTextHints(),
    priority: async label => { const select = await view.harness(MatSelectHarness, { selector: '#priority' }); if (!select) throw new Error('#priority — это <mat-select>.'); await select.clickOptions({ text: label }); await view.stable(); },
    submit: () => view.click('button[type=submit]'), focused: () => document.activeElement?.id ?? '',
    leave: async selector => { view.find(selector).focus(); view.find(selector).blur(); await view.stable(); },
  });
}
/** The learner's Sass turned into CSS, as the build does. */
async function css(context, file) {
  const sass = await import('sass'), libraries = join(dirname(fileURLToPath(import.meta.url)), '../../node_modules');
  try { return sass.compile(join(dirname(context.solutionFile), file), { loadPaths: [libraries], logger: sass.Logger.silent }).css; } catch (error) { throw new Error(`${file} не собирается: ${error.sassMessage ?? error.message}`); }
}
/** What a person sees and does in a Material table with a paginator. */
async function paged(view, http) {
  const [{ MatPaginatorHarness }, { MatSortHarness }, { MatTableHarness }] = await Promise.all([import('@angular/material/paginator/testing'), import('@angular/material/sort/testing'), import('@angular/material/table/testing')]);
  const one = async (type, what) => { const found = await view.harness(type); if (!found) throw new Error(`На странице нет ${what}. Сейчас отрисовано: ${view.text().slice(0, 200) || '(пусто)'}`); return found; };
  const header = async name => { const found = (await (await one(MatSortHarness, 'таблицы с matSort')).getSortHeaders({ label: name }))[0]; if (!found) throw new Error(`Колонка «${name}» не сортируется: нужен mat-sort-header.`); return found; };
  return Object.assign(view, {
    http, paginator: () => one(MatPaginatorHarness, '<mat-paginator>'),
    asked: () => { const { page, size, sort, dir } = http.last().query; return { page: Number(page), size: Number(size), sort, dir }; },
    count: () => http.requests.length,
    async answer() { http.last().answer(); await tick(5); await view.stable(); },
    async columns() { const texts = await (await one(MatTableHarness, 'таблицы mat-table')).getCellTextByColumnName(); return Object.fromEntries(Object.entries(texts).map(([name, column]) => [name, { header: column.headerText[0], cells: column.text }])); },
    async order(name) { await (await header(name)).click(); await view.stable(); },
    async arrows() { const headers = await (await one(MatSortHarness, 'таблицы с matSort')).getSortHeaders(); return Object.fromEntries((await Promise.all(headers.map(async item => [await item.getLabel(), await item.getSortDirection()]))).filter(([, direction]) => direction)); },
    /** The address without the values that mean «as usual». */
    address: () => { const { searchParams } = new URL(view.url(), 'http://localhost'), usual = { sort: 'created', dir: 'desc', page: '1', size: '10' }; return Object.fromEntries(Object.keys(usual).map(name => [name, searchParams.get(name) ?? usual[name]])); },
  });
}
/** The table page at an address. The check answers the requests itself. */
async function table(solution, url, options = {}) {
  need(solution, 'IssuesTable', 'RussianPaginator');
  const [{ MatPaginatorIntl }, http] = await Promise.all([import('@angular/material/paginator'), server({ hold: true, ...options })]);
  return paged(await withMaterial(await visit(solution.routes, url, { providers: [...http.providers, { provide: MatPaginatorIntl, useClass: solution.RussianPaginator }] })), http);
}
/** Row menus, windows and messages. Animations are off: a window disappears at once. */
const still = async () => ({ provide: (await import('@angular/material/core')).MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } });
async function acting(view, http) {
  const [{ MatMenuHarness }, { MatDialogHarness }, { MatSnackBar }, { TestBed }] = await Promise.all([import('@angular/material/menu/testing'), import('@angular/material/dialog/testing'), import('@angular/material/snack-bar'), import('@angular/core/testing')]);
  const now = async (ms = 20) => { await tick(ms); await view.stable(); };
  const button = id => { const found = view.all('button').find(item => item.getAttribute('aria-label') === `Действия с ${id}`); if (!found) throw new Error(`Нет кнопки с aria-label «Действия с ${id}».`); return found; };
  return Object.assign(view, {
    http, now, button,
    async answer(act = request => request.answer()) { act(http.last()); await now(); },
    /** What the message at the bottom says, what its button offers and how long it stays. */
    message: () => { const container = document.querySelector('mat-snack-bar-container'); return container && [container.querySelector('[matSnackBarLabel]')?.textContent.trim(), container.querySelector('.mat-mdc-snack-bar-action')?.textContent.trim() ?? null, TestBed.inject(MatSnackBar)._openedSnackBarRef?.containerInstance.snackBarConfig.duration ?? 0]; },
    async menu(id) { button(id).focus(); const menu = await view.harness(MatMenuHarness, { selector: `[aria-label="Действия с ${id}"]` }); if (!menu) throw new Error(`Кнопка «Действия с ${id}» не открывает mat-menu: нужен matMenuTriggerFor.`); await menu.open(); return Promise.all((await menu.getItems()).map(async item => { const text = (await item.getText()).trim(); return { text, disabled: await item.isDisabled(), click: async () => { await item.click(); await now(); } }; })); },
    async choose(id, label) { const items = await view.menu(id), item = items.find(({ text }) => text === label); if (!item) throw new Error(`В меню нет пункта «${label}». Есть: ${items.map(({ text }) => text).join(', ')}.`); await item.click(); },
    dialog: () => view.harness(MatDialogHarness),
    async press(label) { const found = [...document.querySelectorAll('mat-dialog-container button')].find(item => item.textContent.trim() === label); if (!found) throw new Error(`В окне нет кнопки «${label}».`); await view.click(found); await now(); },
    writes: () => http.requests.filter(({ method }) => method !== 'GET').map(({ method, path }) => `${method} ${path}`),
  });
}
async function queue(solution, options = {}) {
  need(solution, 'IssueQueue', 'provideIcons');
  const http = await server({ hold: true, ...options }), view = await acting(await withMaterial(await render(solution.IssueQueue, { providers: [...http.providers, solution.provideIcons(), await still()] })), http);
  Object.assign(view, { row: id => view.button(id).closest('li'), ids: () => view.all('li .title').map(item => item.textContent.trim().split(' ')[0]) });
  await view.answer(); return view;
}
/** The whole screen of the workshop at an address. `resize` changes the width the media queries see. */
async function desk(solution, url = '/issues', options = {}) {
  need(solution, 'IssueDesk', 'RussianPaginator', 'provideIcons', 'Questions');
  const [{ MatPaginatorIntl }, { MatSelectHarness }, http] = await Promise.all([import('@angular/material/paginator'), import('@angular/material/select/testing'), server({ hold: true, ...options })]);
  let width = options.width ?? 1200; const watching = new Set(), fits = query => { const [, side, limit] = /\((max|min)-width:\s*([\d.]+)px\)/.exec(query) ?? []; return side ? (side === 'max' ? width <= Number(limit) : width >= Number(limit)) : false; };
  window.matchMedia = media => { const item = { media, get matches() { return fits(media); }, addListener: listener => watching.add([item, listener]), removeListener: listener => watching.forEach(pair => pair[1] === listener && watching.delete(pair)) }; item.addEventListener = (_, listener) => item.addListener(listener); item.removeEventListener = (_, listener) => item.removeListener(listener); return item; };
  const asked = { questions: 0, leaving: false }, Questions = { provide: solution.Questions, useValue: { leave: () => { asked.questions++; return asked.leaving; } } };
  const view = await withMaterial(await visit(solution.routes, url, { providers: [...http.providers, solution.provideIcons(), Questions, { provide: MatPaginatorIntl, useClass: solution.RussianPaginator }, await still()] }));
  await paged(view, http); await acting(view, http);
  Object.assign(view, {
    person: asked, ids: () => view.all('tbody tr').map(item => item.textContent.match(/ISS-\d+/)?.[0]).filter(Boolean), row: id => view.button(id).closest('tr'), reads: () => http.requests.filter(({ method }) => method === 'GET').length,
    async resize(to) { width = to; for (const [item, listener] of watching) listener({ matches: item.matches, media: item.media }); await view.now(); },
    params: () => Object.fromEntries(new URL(view.url(), 'http://localhost').searchParams), async search(text) { await view.type('#q', text); await view.now(350); },
    async pick(selector, text) { const select = await view.harness(MatSelectHarness, { selector }); if (!select) throw new Error(`${selector} — это <mat-select>.`); await select.clickOptions({ text }); await view.now(); },
    inside: selector => { const found = document.querySelector(`mat-dialog-container ${selector}`); if (!found) throw new Error(`В окне нет ${selector}.`); return found; }, opened: () => document.querySelectorAll('mat-dialog-container').length,
    write: async (selector, text) => { const field = view.inside(selector); field.value = text; field.dispatchEvent(new Event('input', { bubbles: true })); await view.now(); },
    problems: () => [...document.querySelectorAll('mat-dialog-container mat-error')].map(item => item.textContent.trim()), body: () => http.requests.findLast(({ method }) => method !== 'GET').body,
    async create() { const found = view.all('button').find(item => item.textContent.trim().endsWith('Новая заявка')); if (!found) throw new Error('Нет кнопки «Новая заявка».'); found.focus(); await view.click(found); await view.now(); return found; },
  });
  if (options.answered !== false) await view.answer(); return view;
}
/** The board. jsdom knows no sizes, so it gets them here: columns side by side, cards one under another. Then real mouse events work. */
async function kanban(solution) {
  need(solution, 'IssueBoard');
  const http = await server({ hold: true }), view = await withMaterial(await render(solution.IssueBoard, { providers: http.providers })), now = async (ms = 20) => { await tick(ms); await view.stable(); };
  const box = (x, y, width, height) => ({ x, y, left: x, top: y, width, height, right: x + width, bottom: y + height, toJSON() {} }), lists = () => view.all('.cdk-drop-list');
  const place = element => {
    const list = element.closest('.cdk-drop-list'), column = lists().indexOf(list), row = list ? [...list.querySelectorAll('.cdk-drag')].indexOf(element.closest('.cdk-drag')) : -1;
    return column < 0 ? box(0, 0, 0, 0) : row < 0 ? box(column * 300, 100, 280, 600) : box(column * 300 + 10, 110 + row * 60, 260, 50);
  };
  Element.prototype.getBoundingClientRect = function () { return place(this); };
  document.elementFromPoint = (x, y) => lists().find(list => { const { left, right, top, bottom } = place(list); return x >= left && x <= right && y >= top && y <= bottom; }) ?? document.body;
  const sections = () => view.all('section'), section = label => { const found = sections().find(item => item.querySelector('h2')?.textContent.trim().startsWith(label)); if (!found) throw new Error(`Нет колонки «${label}».`); return found; };
  const card = id => { const found = view.all('.card').find(item => item.textContent.includes(id)); if (!found) throw new Error(`На доске нет карточки ${id}.`); return found; };
  Object.assign(view, {
    http, now, card, column: label => [...section(label).querySelectorAll('.card')].map(item => item.textContent.match(/ISS-\d+/)?.[0]),
    board: () => sections().map(item => [...item.querySelectorAll('.card')].length), counts: () => sections().map(item => Number(item.querySelector('.count').textContent)),
    button: id => { const found = card(id).querySelector(`button[aria-label="Переместить ${id}"]`); if (!found) throw new Error(`В карточке нет кнопки с aria-label «Переместить ${id}».`); return found; },
    writes: () => http.requests.filter(({ method }) => method !== 'GET').map(({ method, path, body }) => `${method} ${path} ${body?.status ?? ''}`.trim()),
    async answer(act = request => request.answer()) { act(http.last()); await now(); }, popover: () => inBody('.popover'), options: () => [...document.querySelectorAll('.popover button')].map(item => item.textContent.trim()),
    /** Takes a card with the mouse and lets it go over a column. */
    async drag(id, label) {
      const item = card(id).closest('.cdk-drag'), target = section(label).querySelector('.cdk-drop-list'); if (!item) throw new Error('Карточку нельзя взять мышью: нужен cdkDrag.'); if (!target) throw new Error(`В колонку «${label}» нельзя положить: нужен cdkDropList.`);
      const send = (element, type, { left, top }, shift = 0) => element.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: left + 20 + shift, clientY: top + 20 + shift, buttons: type === 'mouseup' ? 0 : 1, detail: 1 })), from = place(item), to = place(target);
      send(item, 'mousedown', from); send(document, 'mousemove', from, 10); send(document, 'mousemove', to); send(document, 'mousemove', to, 5); send(document, 'mouseup', to, 5); await now();
    },
    async choose(id, label) { view.button(id).focus(); await view.click(view.button(id)); await now(); const found = [...document.querySelectorAll('.popover button')].find(item => item.textContent.trim() === label); if (!found) throw new Error(`В слое .popover нет кнопки «${label}».`); await view.click(found); await now(); },
    said: async () => { await tick(130); return inBody('.cdk-live-announcer-element')?.textContent ?? ''; },
  });
  await view.answer(); return view;
}
const RAW_COLOR = /#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\(|:\s*(white|black|red|green)\b/i;

export const week12 = {
  'w12-01-ex1': component({
    grid: async solution => {
      const view = await board(solution), look = selector => [500, 800, 1000, 1300].map(width => parts(cell(view.find(selector)), width));
      same(look('.issue'), [12, 6, 6, 4], 'Карточка занимает 12, 6, 6 и 4 части ряда при ширине 500, 800, 1000 и 1300. Ряд — .row, его прямые дети — колонки.');
      same(look('.filter'), [12, 12, 3, 3], 'Фильтр занимает 12, 12, 3 и 3 части ряда при тех же ширинах.');
      same(new Set(view.all('.issue').map(cell)).size, 6, 'У каждой карточки своя колонка — прямой ребёнок .row. Лишний блок между рядом и колонками ломает сетку.');
      const wide = [...cell(view.find('.filter')).parentElement.children].filter(item => item.querySelector('.issue'));
      ok(wide.length === 1, 'Рядом с фильтром в том же .row лежит один блок со всеми карточками.');
      same([500, 800, 1000, 1300].map(width => parts(wide[0], width)), [12, 12, 9, 9], 'Блок со списком занимает 12, 12, 9 и 9 частей.');
    },
    classes: async (solution, context) => {
      const view = await board(solution);
      same(view.all('.issue.card').length, 6, 'Карточка — .card.'); same(view.all('.issue .status').map(item => [...item.classList].filter(name => name === 'badge' || name.startsWith('text-bg-')).toSorted().join(' ')), ['badge text-bg-primary', 'badge text-bg-warning', 'badge text-bg-primary', 'badge text-bg-secondary', 'badge text-bg-warning', 'badge text-bg-primary'], 'Статус — .badge цвета из README.');
      ok(view.all('button').every(button => button.classList.contains('btn')) && view.find('#status').classList.contains('form-select'), 'Кнопки — .btn, выбор статуса — .form-select.');
      for (const file of ['board.ts', 'status-dialog.ts']) ok(!/\bstyle(s|Urls?)\s*:/.test(await sourceOf(context, file)), `В ${file} появились свои стили. Здесь хватает классов Bootstrap.`);
      ok(!/style\s*=|\[style/.test(await sourceOf(context, 'board.html')), 'В board.html есть атрибут style. Здесь хватает классов Bootstrap.');
    },
    filter: async solution => {
      const view = await board(solution); await view.type('#status', 'IN_PROGRESS'); same(view.texts('.issue .status'), ['В работе', 'В работе'], 'Фильтр по статусу работает, как в исходной версии.');
      await view.type('#status', ''); same(view.all('.issue').length, 6, '«Все» возвращает полный список.');
    },
    open: async solution => {
      const view = await board(solution); view.all('.issue button')[1].focus(); await view.change(1); const modal = view.modal();
      ok(modal, 'Окно не открылось. Его открывает NgbModal.'); ok(modal.textContent.includes('ISS-002'), 'В окне видно, чей статус меняют: ISS-002.');
      same(inBody('#new-status')?.value, 'IN_PROGRESS', 'В #new-status выбран нынешний статус заявки.');
      const title = document.getElementById(modal.getAttribute('aria-labelledby') ?? ''); ok(title && modal.contains(title) && title.textContent.trim(), 'У окна есть имя: ariaLabelledBy с id заголовка этого окна.');
      same(document.activeElement?.id, 'new-status', 'Фокус сразу на выборе статуса: ngbAutofocus.'); ok(inBody('.modal-header') && inBody('.modal-body') && inBody('.modal-footer'), 'Окно собрано из .modal-header, .modal-body и .modal-footer.');
    },
    save: async solution => {
      const view = await board(solution); view.all('.issue button')[0].focus(); await view.change(0); await view.type('#new-status', 'DONE'); same(view.texts('.issue .status')[0], 'Открыта', 'Пока не нажали «Сохранить», заявка прежняя.');
      await view.press('Сохранить'); same([view.texts('.issue .status')[0], view.modal()], ['Закрыта', null], '«Сохранить» меняет статус и закрывает окно.');
      ok(document.activeElement === view.all('.issue button')[0], 'Фокус вернулся на кнопку, которая открыла окно.');
      await view.change(2); same(inBody('#new-status').value, 'OPEN', 'Окно для другой заявки показывает её статус.'); await view.press('Сохранить'); same(view.texts('.issue .status').slice(0, 3), ['Закрыта', 'В работе', 'Открыта'], 'Меняется только своя заявка.');
    },
    cancel: async solution => {
      const view = await board(solution), before = view.texts('.issue .status'), gone = how => same([view.modal(), view.texts('.issue .status')], [null, before], `${how}: окно закрыто, статусы прежние, ошибок в консоли нет.`);
      const open = async () => { await view.change(0); await view.type('#new-status', 'DONE'); };
      await open(); await view.press('Отмена'); gone('«Отмена»'); await open(); await view.press('Закрыть'); gone('Крестик с aria-label="Закрыть"');
      await open(); await view.key('#new-status', 'Escape'); await settle(view, 60); gone('Escape'); await open(); await view.click(view.modal()); await settle(view); gone('Нажатие мимо окна');
      await open(); await view.press('Сохранить'); same(view.texts('.issue .status')[0], 'Закрыта', 'После отказов окно по-прежнему сохраняет.');
    },
  }, 'board.ts', ['board.ts', 'board.html', 'status-dialog.ts']),
  'w12-02-ex1': component({
    fields: async solution => {
      const view = await materialForm(solution), { MatInputHarness } = await import('@angular/material/input/testing'), { MatSelectHarness } = await import('@angular/material/select/testing');
      for (const label of ['Название', 'Срочность', 'Описание']) same(await (await view.field(label)).getAppearance(), 'outline', `Вид поля «${label}» задан общей настройкой, свой appearance не нужен.`);
      ok(await (await view.field('Название')).getControl(MatInputHarness) && await (await view.field('Описание')).getControl(MatInputHarness) && await (await view.field('Срочность')).getControl(MatSelectHarness), 'Внутри полей — matInput и mat-select.');
      const select = await (await view.field('Срочность')).getControl(MatSelectHarness); same(await select.getValueText(), 'Средняя', 'Срочность новой заявки — средняя.');
      await select.open(); same(await Promise.all((await select.getOptions()).map(option => option.getText())), ['Низкая', 'Средняя', 'Высокая'], 'Варианты срочности — mat-option.'); await select.close();
      same(view.all('form label').filter(label => !label.closest('mat-form-field')).length, 0, 'Подпись поля теперь в mat-label, отдельный label не нужен.');
    },
    calm: async solution => {
      const view = await materialForm(solution); same([await view.errors('Название'), await view.errors('Описание')], [[], []], 'Форма только открылась: ошибок не видно.');
      await view.type('#title', 'Не'); same(await view.errors('Название'), [], 'Человек ещё печатает: ошибки не видно.'); await view.leave('#title'); same(await view.errors('Название'), ['Не меньше 3 символов.'], 'Вышел из поля: текст ошибки в mat-error.');
      await view.type('#title', 'Не печатает'); same(await view.errors('Название'), [], 'Исправил — ошибки нет.');
    },
    group: async solution => {
      const view = await materialForm(solution), text = 'Для высокой срочности опишите последствия: не меньше 20 символов.'; await view.priority('Высокая'); same(await view.errors('Описание'), [], 'До описания ещё не дошли: ошибки не видно.');
      await view.leave('#description'); same(await view.errors('Описание'), [text], 'Правило двух полей показано у описания, хотя само поле правильное. Об ошибке группы Material узнаёт из errorStateMatcher.');
      ok((await view.field('Описание')) && view.find('#description').closest('mat-form-field').classList.contains('mat-form-field-invalid'), 'Поле «Описание» красное.');
      await view.priority('Низкая'); same(await view.errors('Описание'), [], 'Срочность снизили — ошибка ушла.');
    },
    submit: async solution => {
      const view = await materialForm(solution); await view.submit(); same([view.saved, await view.errors('Название'), view.focused()], [[], ['Не меньше 3 символов.'], 'title'], 'Пустая форма не отправлена, ошибка видна, фокус на названии.');
      await view.type('#title', ' Не печатает принтер '); await view.priority('Высокая'); await view.submit(); same([view.saved.length, view.focused(), (await view.errors('Описание')).length], [0, 'description', 1], 'Не хватает описания: фокус на нём.');
      await view.type('#description', 'Второй этаж не печатает договоры.'); await view.submit(); same(view.saved, [{ title: 'Не печатает принтер', description: 'Второй этаж не печатает договоры.', priority: 'HIGH' }], 'Правильная форма отправлена один раз.');
    },
    again: async solution => {
      const view = await materialForm(solution); await view.type('#title', 'Первая заявка'); await view.submit(); same([view.saved.length, view.find('#title').value], [1, ''], 'После отправки поля пустые.');
      same([await view.errors('Название'), view.all('.mat-form-field-invalid').length], [[], 0], 'Пустая форма после отправки не красная. form.reset() не снимает отметку «отправлена», а Material на неё смотрит.');
      await view.submit(); same(await view.errors('Название'), ['Не меньше 3 символов.'], 'Вторая заявка проверяется так же, как первая.');
    },
    clear: async solution => {
      const view = await materialForm(solution), { MatButtonHarness } = await import('@angular/material/button/testing'), button = () => view.all('button').find(item => item.getAttribute('aria-label') === 'Очистить название');
      ok(!button(), 'Пока название пустое, кнопки очистки нет.'); await view.type('#title', 'Лишнее'); ok(button(), 'Появилась кнопка-значок с aria-label «Очистить название».');
      same([button().type, button().closest('mat-form-field') === view.find('#title').closest('mat-form-field'), button().querySelector('mat-icon svg') !== null], ['button', true, true], 'Кнопка не отправляет форму, стоит внутри поля (matSuffix) и показывает значок из icons.ts.');
      await view.click(button()); same([view.find('#title').value, view.focused(), view.saved, await view.errors('Название')], ['', 'title', [], []], 'Название очищено, фокус вернулся в поле, ошибки ещё нет.');
      const main = await view.harness(MatButtonHarness, { selector: '[type=submit]' }); ok(main && await main.getAppearance() === 'filled' && (await main.getText()).includes('Создать') && view.find('[type=submit] mat-icon svg'), '«Создать» — главная кнопка (filled) со значком add.');
    },
    hints: async solution => {
      const view = await materialForm(solution); same(await view.hints('Описание'), ['0 / 2000'], 'Счётчик — mat-hint у описания.'); await view.type('#description', 'Текст'); same(await view.hints('Описание'), ['5 / 2000'], 'Счётчик обновляется.');
      same(view.all('.warning').length, 0, 'Обычная срочность: предупреждения нет.'); await view.priority('Высокая'); ok(view.text('.warning').includes('Дежурный получит звонок сразу.') && view.find('.warning mat-icon svg'), 'Высокая срочность: .warning с текстом и значком warning.');
    },
    theme: async (solution, context) => {
      const theme = await css(context, 'theme.scss'), form = await css(context, 'issue-form.scss');
      ok(/--mat-sys-primary: light-dark\(#026e00/.test(theme), 'Основной цвет темы — mat.$green-palette.'); ok(/--mat-form-field-container-height: 52px/.test(theme), 'Плотность темы −1.');
      ok(/color-scheme:\s*light dark/.test(theme), 'Тёмную тему выбирает система человека: color-scheme.'); ok(!RAW_COLOR.test(form), `В issue-form.scss остался цвет числом: ${RAW_COLOR.exec(form)?.[0]}. Возьмите переменную темы, иначе в тёмной теме текст не прочитать.`);
      ok(/var\(--mat-sys-[\w-]+\)/.test(form.slice(form.indexOf('.warning'))), 'Цвета .warning — из переменных --mat-sys-….');
    },
  }, 'issue-form.ts', ['issue-form.ts', 'issue-form.html', 'issue-form.scss', 'theme.scss'], { library: ['icons.ts'] }),
  'w12-03-ex1': component({
    columns: async solution => {
      const view = await table(solution, '/issues'); await view.answer(); const columns = await view.columns(), first = view.http.model.issues.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))[0], date = new Date(first.createdAt);
      same(Object.fromEntries(Object.entries(columns).map(([name, column]) => [name, column.header])), { title: 'Заявка', status: 'Статус', priority: 'Приоритет', created: 'Создана' }, 'Колонки таблицы: имена matColumnDef и заголовки.');
      same([columns.status.cells[0], columns.priority.cells[0], columns.created.cells[0], columns.title.cells.length], ['Открыта', 'Высокий', [date.getDate(), date.getMonth() + 1, date.getFullYear()].map(part => String(part).padStart(2, '0')).join('.'), 10], 'Статус и приоритет словами, дата вида 29.10.2026, десять строк.');
      ok(columns.title.cells[0].includes(first.id) && columns.title.cells[0].includes(first.title), 'В колонке «Заявка» номер и название.'); same(view.find('td a').getAttribute('href'), `/issues/${first.id}`, 'Название — ссылка на заявку.');
    },
    address: async solution => {
      for (const [url, query] of Object.entries({ '/issues': { page: 0, size: 10, sort: 'created', dir: 'desc' }, '/issues?sort=title&dir=asc&page=3&size=5': { page: 2, size: 5, sort: 'title', dir: 'asc' }, '/issues?sort=priority&page=2': { page: 1, size: 10, sort: 'priority', dir: 'desc' }, '/issues?sort=random&dir=up&page=-1&size=7': { page: 0, size: 10, sort: 'created', dir: 'desc' } }))
        same((await table(solution, url)).asked(), query, `Адрес ${url} должен дать такой запрос.`);
    },
    arrows: async solution => {
      const view = await table(solution, '/issues'); await view.answer(); same(await view.arrows(), { Создана: 'desc' }, 'Стрелка стоит у колонки из адреса, по умолчанию — «Создана», новые сначала.');
      await view.go('/issues?sort=title&dir=asc'); await view.answer(); same(await view.arrows(), { Заявка: 'asc' }, 'Адрес сменился — стрелка переехала.'); await view.back(); await view.answer(); same(await view.arrows(), { Создана: 'desc' }, '«Назад» возвращает и стрелку.');
      same(view.all('th[aria-sort]').length, 3, 'Сортируются «Заявка», «Приоритет» и «Создана», а «Статус» — нет.');
    },
    order: async solution => {
      const view = await table(solution, '/issues?page=3&size=5'); await view.answer(); await view.order('Приоритет'); same([view.address(), view.asked()], [{ sort: 'priority', dir: 'desc', page: '1', size: '5' }, { page: 0, size: 5, sort: 'priority', dir: 'desc' }], 'Первое нажатие на «Приоритет»: срочные сначала, снова первая страница, размер прежний.');
      const dirs = []; for (let press = 0; press < 3; press++) { await view.answer(); await view.order('Заявка'); dirs.push(`${view.asked().sort} ${view.asked().dir}`); }
      same(dirs, ['title asc', 'title desc', 'title asc'], 'Три нажатия на «Заявка»: по алфавиту, наоборот и снова по алфавиту. Третье не выключает сортировку: matSortDisableClear.'); await view.answer(); same((await view.columns()).title.cells.length, 5, 'Строки пришли с сервера.');
    },
    pages: async solution => {
      const view = await table(solution, '/issues?sort=title&dir=asc'); await view.answer(); same(await (await view.paginator()).getRangeLabel(), '1–10 из 32', 'Листалка знает, сколько найдено всего.');
      await (await view.paginator()).goToNextPage(); same([view.address(), view.asked().page], [{ sort: 'title', dir: 'asc', page: '2', size: '10' }, 1], 'Следующая страница: адрес с единицы, запрос с нуля, порядок прежний.'); await view.answer(); same(await (await view.paginator()).getRangeLabel(), '11–20 из 32', 'Диапазон второй страницы.');
      await (await view.paginator()).goToPreviousPage(); same(view.address().page, '1', 'И обратно.'); await view.answer(); await view.go('/issues?page=3'); await view.answer(); await (await view.paginator()).setPageSize(5);
      same([view.address(), view.asked().page], [{ sort: 'created', dir: 'desc', page: '5', size: '5' }, 4], 'Размер 5 вместо 10: на экране остаётся та же первая заявка, это страница 5. Номер уже посчитан в событии.');
    },
    words: async solution => {
      const words = new solution.RussianPaginator(); same([words.itemsPerPageLabel, words.nextPageLabel, words.previousPageLabel], ['На странице', 'Следующая страница', 'Предыдущая страница'], 'Подписи листалки.');
      same([[0, 10, 32], [3, 10, 32], [0, 10, 0], [0, 5, 5], [9, 10, 32]].map(args => words.getRangeLabel(...args)), ['1–10 из 32', '31–32 из 32', '0 из 0', '1–5 из 5', '0 из 32'], 'getRangeLabel(страница с нуля, размер, всего): неполная страница, пустой список, страница за краем.');
    },
    wait: async solution => {
      const view = await table(solution, '/issues'), bar = () => view.all('mat-progress-bar').length; same([bar(), view.all('mat-paginator').length], [1, 0], 'Первая загрузка: полоса есть, таблицы и листалки ещё нет.'); await view.answer(); same([bar(), view.find('table').getAttribute('aria-busy')], [0, 'false'], 'Ответ пришёл: полосы нет.');
      await (await view.paginator()).goToNextPage(); same([bar(), view.find('table').getAttribute('aria-busy'), view.all('tbody a').length], [1, 'true', 10], 'Пока едет вторая страница, прежние строки на месте, сверху полоса, у таблицы aria-busy="true".');
    },
    failed: async solution => {
      const view = await table(solution, '/issues?sort=title&dir=asc'); view.http.last().fail(503, 'Сервер перегружен.'); await view.stable(); ok(view.text('.failed').includes('Сервер перегружен.') && !view.all('table').length, 'Отказ: причина в .failed вместо таблицы.');
      const before = view.count(); await view.click('.failed .retry'); same([view.count(), view.asked().sort], [before + 1, 'title'], '«Повторить» отправляет тот же запрос.'); await view.answer(); same([view.all('.failed').length, view.all('tbody a').length], [0, 10], 'Повтор удался.');
    },
    empty: async solution => {
      const view = await table(solution, '/issues', { issues: [] }); await view.answer(); same([view.text('tbody'), await (await view.paginator()).getRangeLabel()], ['Заявок нет.', '0 из 0'], 'Пустой список: строка из matNoDataRow, заголовки и листалка на месте.');
    },
    back: async solution => {
      const view = await table(solution, '/issues?sort=title&dir=asc&page=2'); await view.answer(); await view.click('tbody a'); ok(/^\/issues\/ISS-\d+\?/.test(view.url()), 'Ссылка на заявку сохраняет параметры списка.'); await view.click('a'); same([view.address(), view.asked()], [{ sort: 'title', dir: 'asc', page: '2', size: '10' }, { page: 1, size: 10, sort: 'title', dir: 'asc' }], 'Из заявки человек возвращается к той же странице и тому же порядку.');
    },
  }, 'issues-table.ts', ['issues-table.ts', 'issues-table.html', 'issues-table.scss', 'paginator-ru.ts'], { library: ['routes.ts'] }),
  'w12-04-ex1': component({
    menu: async solution => {
      const view = await queue(solution); same(view.ids().length, 8, 'В очереди восемь первых заявок.'); same((await view.menu('ISS-032')).map(({ text, disabled }) => [text, disabled]), [['Закрыть', false], ['Удалить…', false]], 'Меню открытой заявки.');
      const other = await queue(solution); same((await other.menu('ISS-030')).map(({ text, disabled }) => [text, disabled]), [['Закрыть', true], ['Удалить…', false]], 'Закрытую заявку закрыть нельзя, удалить можно.');
    },
    close: async solution => {
      const view = await queue(solution); await view.choose('ISS-032', 'Закрыть'); same([view.writes(), view.row('ISS-032').querySelector('.status').textContent, view.row('ISS-032').getAttribute('aria-busy')], [['PATCH /api/issues/ISS-032'], 'Открыта', 'true'], 'Пока сервер не ответил, статус прежний, у строки aria-busy="true".');
      await view.answer(); same([view.row('ISS-032').querySelector('.status').textContent, view.row('ISS-032').getAttribute('aria-busy'), view.message()], ['Закрыта', 'false', ['ISS-032 закрыта', null, 5000]], 'Сервер подтвердил: новый статус и сообщение на 5 секунд.');
    },
    ask: async solution => {
      const view = await queue(solution); await view.choose('ISS-031', 'Удалить…'); const dialog = await view.dialog(); ok(dialog, 'Окно не открылось. Его открывает MatDialog.'); same(view.writes(), [], 'Пока человек не подтвердил, запроса нет.');
      ok((await dialog.getTitleText()).includes('ISS-031') && (await dialog.getContentText()).includes('Подсказать номер телефона поддержки'), 'В заголовке окна номер, в тексте — название заявки.'); same(await dialog.getRole(), 'alertdialog', 'Опасный вопрос: role окна — alertdialog.');
      const title = document.getElementById(await dialog.getAriaLabelledby() ?? ''); ok(title?.textContent.includes('ISS-031'), 'Имя окна — его заголовок (mat-dialog-title).'); same(document.activeElement?.textContent.trim(), 'Отмена', 'Фокус на безопасной кнопке «Отмена»: cdkFocusInitial.');
    },
    cancel: async solution => {
      for (const how of ['Отмена', 'Escape', 'мимо окна']) {
        const view = await queue(solution); await view.choose('ISS-031', 'Удалить…');
        if (how === 'Отмена') await view.press(how); else if (how === 'Escape') await view.key(document.querySelector('mat-dialog-container'), 'Escape', { keyCode: 27 }); else await view.click(document.querySelector('.cdk-overlay-backdrop')); await view.now();
        same([await view.dialog(), view.writes(), view.ids().length], [null, [], 8], `${how}: окно закрыто, ничего не удалено.`); ok(document.activeElement === view.button('ISS-031'), `${how}: фокус вернулся на «Действия с ISS-031». Окно открыл пункт меню, а его уже нет: нужен restoreFocus.`);
      }
    },
    remove: async solution => {
      const view = await queue(solution); await view.choose('ISS-031', 'Удалить…'); await view.press('Удалить'); same([view.writes(), view.ids().length, view.row('ISS-031').getAttribute('aria-busy')], [['DELETE /api/issues/ISS-031'], 8, 'true'], 'Ушёл один DELETE. Пока ответа нет, строка на месте с aria-busy="true".');
      same((await view.menu('ISS-031')).map(({ disabled }) => disabled), [true, true], 'Пока заявка удаляется, оба пункта её меню выключены.'); await view.key(document.activeElement, 'Escape', { keyCode: 27 }); await view.now(); view.button('ISS-031').focus();
      await view.answer(); same([view.ids().slice(0, 2), view.message()], [['ISS-032', 'ISS-030'], ['ISS-031 удалена', null, 5000]], 'Строка исчезла, сообщение на 5 секунд.'); ok(document.activeElement === view.button('ISS-030'), 'Фокус был на удалённой строке и перешёл к следующей, а не пропал.');
    },
    edges: async solution => {
      const view = await queue(solution); await view.choose('ISS-025', 'Удалить…'); await view.press('Удалить'); await view.answer(); ok(document.activeElement === view.button('ISS-026'), 'Удалили последнюю строку: фокус на предыдущей.');
      const { startingIssues } = await import('./server.mjs'), one = await queue(solution, { issues: startingIssues().slice(0, 1) }); await one.choose('ISS-001', 'Удалить…'); await one.press('Удалить'); await one.answer(); same([one.text('ul'), document.activeElement?.tagName], ['Заявок нет.', 'H1'], 'Строк не осталось: фокус на заголовке.');
      const busy = await queue(solution); await busy.choose('ISS-031', 'Удалить…'); await busy.press('Удалить'); busy.button('ISS-028').focus(); await busy.answer(); ok(document.activeElement === busy.button('ISS-028'), 'Человек уже перешёл к другой строке: фокус у него не отбирают.');
    },
    gone: async solution => {
      const view = await queue(solution); await view.choose('ISS-031', 'Удалить…'); await view.press('Удалить'); await view.answer(request => request.fail(404, 'Заявка не найдена.')); same([view.ids().includes('ISS-031'), view.message()], [false, ['ISS-031 уже удалена', null, 5000]], 'Ответ 404: заявки и так нет. Это не отказ.');
    },
    refused: async solution => {
      const view = await queue(solution); await view.choose('ISS-031', 'Удалить…'); await view.press('Удалить'); await view.answer(request => request.fail(503, 'Сервер перегружен.'));
      same([view.ids().length, view.row('ISS-031').getAttribute('aria-busy'), view.message()], [8, 'false', ['ISS-031: Сервер перегружен.', 'Повторить', 0]], 'Отказ: строка на месте, причина и «Повторить». Такое сообщение само не исчезает.');
      await view.click('.mat-mdc-snack-bar-action'); await view.now(); same([view.writes().length, await view.dialog()], [2, null], '«Повторить» отправляет тот же запрос без нового вопроса.'); await view.answer(); same([view.ids().length, view.message()?.[0]], [7, 'ISS-031 удалена'], 'Повтор удался.');
      await view.choose('ISS-032', 'Закрыть'); await view.answer(request => request.fail(500, 'Сбой.')); same([view.row('ISS-032').querySelector('.status').textContent, view.message()], ['Открыта', ['ISS-032: Сбой.', 'Повторить', 0]], 'Отказ при закрытии заявки показан так же, статус прежний.');
    },
  }, 'issue-queue.ts', ['issue-queue.ts', 'issue-queue.html', 'confirm-delete.ts'], { library: ['icons.ts'] }),
  'w12-05-ex1': component({
    mouse: async solution => {
      const view = await kanban(solution); same([view.counts(), view.column('Открыта')], [[5, 2, 3], ['ISS-032', 'ISS-031', 'ISS-028', 'ISS-026', 'ISS-023']], 'Десять заявок в трёх колонках.');
      await view.drag('ISS-031', 'В работе'); same([view.column('В работе'), view.counts()], [['ISS-031', 'ISS-029', 'ISS-025'], [4, 3, 3]], 'Карточку положили в «В работе»: она там сразу, новые сверху, счётчики верны.');
      same([view.writes(), view.card('ISS-031').getAttribute('aria-busy')], [['PATCH /api/issues/ISS-031 IN_PROGRESS'], 'true'], 'Ушёл один PATCH со статусом колонки. До ответа у карточки aria-busy="true".'); await view.answer(); same([view.column('В работе')[0], view.card('ISS-031').getAttribute('aria-busy')], ['ISS-031', 'false'], 'Сервер согласился: карточка осталась, ожидания нет.');
      await view.drag('ISS-030', 'Открыта'); same([view.column('Открыта'), view.writes().at(-1)], [['ISS-032', 'ISS-030', 'ISS-028', 'ISS-026', 'ISS-023'], 'PATCH /api/issues/ISS-030 OPEN'], 'И в обратную сторону. Место в колонке задаёт порядок заявок, а не точка, где отпустили мышь.');
    },
    same: async solution => { const view = await kanban(solution); await view.drag('ISS-026', 'Открыта'); same([view.writes(), view.column('Открыта')], [[], ['ISS-032', 'ISS-031', 'ISS-028', 'ISS-026', 'ISS-023']], 'Положили в ту же колонку: порядок прежний, запроса нет.'); },
    waiting: async solution => {
      const view = await kanban(solution); await view.drag('ISS-031', 'Закрыта'); const first = view.http.last(); await view.drag('ISS-031', 'Открыта'); same([view.writes().length, view.column('Закрыта')[0]], [1, 'ISS-031'], 'Сервер ещё не ответил: эту карточку взять нельзя.');
      same([view.button('ISS-031').getAttribute('aria-disabled'), view.button('ISS-031').disabled], ['true', false], 'Кнопка на это время aria-disabled="true", а не disabled: с выключенной кнопки пропал бы фокус.'); await view.click(view.button('ISS-031')); await view.now(); same(view.popover(), null, 'Слой у такой карточки не открывается.');
      await view.drag('ISS-032', 'В работе'); same(view.writes().length, 2, 'Соседнюю карточку перенести можно.'); first.fail(503, 'Сервер перегружен.'); await view.now(); view.http.last().answer(); await view.now(); same([view.column('Открыта')[0], view.column('В работе')[0], view.button('ISS-031').getAttribute('aria-disabled')], ['ISS-031', 'ISS-032', 'false'], 'Отказ по одной карточке не возвращает другую.');
    },
    refused: async solution => {
      const view = await kanban(solution); await view.drag('ISS-031', 'В работе'); await view.answer(request => request.fail(503, 'Сервер перегружен.')); same([view.column('Открыта'), view.counts()], [['ISS-032', 'ISS-031', 'ISS-028', 'ISS-026', 'ISS-023'], [5, 2, 3]], 'Отказ: карточка вернулась на своё место.');
      same([view.text('.failed'), view.find('.failed').getAttribute('role')], ['ISS-031 снова в колонке «Открыта». Сервер перегружен.', 'alert'], 'В .failed сказано, что стало с карточкой и почему.'); await view.drag('ISS-031', 'В работе'); same(view.all('.failed').length, 0, 'Следующее перемещение убирает сообщение.');
    },
    layer: async solution => {
      const view = await kanban(solution), button = view.button('ISS-028'); button.focus(); await view.click(button); await view.now(); const layer = view.popover(); ok(layer, 'Кнопка «Переместить» открывает слой .popover.'); ok(layer.closest('.cdk-overlay-container'), 'Слой рисует CDK поверх страницы: cdkConnectedOverlay.');
      same([layer.getAttribute('role'), layer.getAttribute('aria-label'), view.options()], ['dialog', 'Куда переместить ISS-028', ['В работе', 'Закрыта']], 'Роль, имя и две другие колонки.'); same(document.activeElement?.textContent.trim(), 'В работе', 'Фокус на первом варианте: cdkTrapFocusAutoCapture.'); ok(layer.parentElement.querySelector('.cdk-focus-trap-anchor'), 'Tab не выходит из слоя: cdkTrapFocus.');
      await view.key(document.body, 'Escape', { keyCode: 27 }); await view.now(); same([view.popover(), view.writes()], [null, []], 'Escape закрывает слой без запроса.'); ok(document.activeElement === button, 'Фокус вернулся на кнопку.');
      await view.click(button); await view.now(); ok(view.popover(), 'После Escape слой открывается с первого нажатия. CDK закрыл его сам и сообщил об этом событием detach.'); await view.click(inBody('.cdk-overlay-backdrop') ?? document.body); await view.now(); same([view.popover(), view.writes()], [null, []], 'Нажатие мимо слоя закрывает его.');
    },
    keyboard: async solution => {
      const view = await kanban(solution); await view.choose('ISS-028', 'Закрыта'); same([view.popover(), view.column('Закрыта'), view.writes()], [null, ['ISS-030', 'ISS-028', 'ISS-027', 'ISS-024'], ['PATCH /api/issues/ISS-028 DONE']], 'Без мыши то же самое: слой закрыт, карточка в новой колонке, один PATCH.'); ok(document.activeElement === view.button('ISS-028'), 'Фокус на кнопке той же карточки в новой колонке.');
      await view.answer(request => request.fail(500, 'Сбой.')); ok(view.column('Открыта').includes('ISS-028') && document.activeElement === view.button('ISS-028'), 'Отказ вернул карточку, и фокус вернулся вместе с ней.');
      await view.choose('ISS-028', 'В работе'); view.button('ISS-030').focus(); await view.answer(request => request.fail(500, 'Сбой.')); ok(document.activeElement === view.button('ISS-030'), 'Человек уже у другой карточки: фокус у него не отбирают.');
    },
    voice: async solution => {
      const view = await kanban(solution); await view.drag('ISS-031', 'В работе'); same(await view.said(), '', 'Пока сервер не ответил, диктору сказать нечего.'); await view.answer(); same(await view.said(), 'ISS-031 в колонке «В работе»', 'После ответа LiveAnnouncer сообщает, где карточка.');
    },
  }, 'issue-board.ts', ['issue-board.ts', 'issue-board.html']),
  'w12-workshop-ex1': component({
    filters: async solution => {
      const view = await desk(solution, '/issues?q=страниц&status=DONE&page=2&size=5'); const { q, status } = view.http.last().query; same([q, status, view.find('#q').value, view.text('#status')], ['страниц', 'DONE', 'страниц', 'Закрыта'], 'Адрес попадает и в запрос, и в поля.');
      const all = await desk(solution, '/issues?page=2&sort=title&dir=asc'), before = all.reads(); all.find('#q').focus(); await all.type('#q', 'стр'); await all.type('#q', 'страниц'); await tick(100); same(all.reads(), before, 'Пока человек печатает, запроса нет.');
      await all.now(300); same([all.reads(), all.params()], [before + 1, { q: 'страниц', sort: 'title', dir: 'asc' }], 'Пауза 300 мс: один запрос, снова первая страница, порядок прежний.'); await all.answer(); ok(document.activeElement === all.find('#q'), 'Фокус остаётся в поле поиска.');
      await all.pick('#status', 'Закрыта'); same(all.params(), { q: 'страниц', sort: 'title', dir: 'asc', status: 'DONE' }, 'Статус добавился к поиску.'); await all.answer(); await all.pick('#status', 'Любой'); same(all.params(), { q: 'страниц', sort: 'title', dir: 'asc' }, '«Любой» убирает статус из адреса.'); await all.answer();
      await all.go('/issues'); await all.answer(); same([all.find('#q').value, all.text('#status')], ['', 'Любой'], 'Адрес сменился — поля вместе с ним.');
    },
    empty: async solution => {
      const view = await desk(solution, '/issues?q=абракадабра&status=OPEN&size=5'); ok(view.text('tbody').includes('Ничего не найдено.'), 'Фильтры ничего не нашли: так и сказано.'); await view.click('.reset'); await view.now(); same(view.params(), { size: '5' }, '«Сбросить фильтры» убирает поиск и статус. Размер страницы остаётся.');
      ok(document.activeElement === view.find('#q'), 'Кнопка сброса исчезла вместе с фокусом: переведите его в поле поиска.'); await view.answer(); same(view.ids().length, 5, 'Список вернулся.'); same((await desk(solution, '/issues', { issues: [] })).text('tbody'), 'Заявок нет.', 'Без фильтров пустой список значит другое: заявок нет.');
    },
    menu: async solution => {
      const view = await desk(solution); same((await view.menu('ISS-032')).map(({ text, disabled }) => [text, disabled]), [['Изменить…', false], ['Закрыть', false], ['Удалить…', false]], 'Меню открытой заявки.'); const other = await desk(solution); same((await other.menu('ISS-030'))[1].disabled, true, 'Закрытую заявку закрыть нельзя.');
      const open = await desk(solution, '/issues?status=OPEN'); await open.choose('ISS-032', 'Закрыть'); same([open.writes(), open.row('ISS-032').getAttribute('aria-busy')], [['PATCH /api/issues/ISS-032'], 'true'], 'Один PATCH, у строки aria-busy="true".'); await open.answer(); same(open.message(), ['ISS-032 закрыта', null, 5000], 'Сообщение на 5 секунд.');
      same(open.http.last().query.status, 'OPEN', 'После записи список перечитан с теми же фильтрами.'); await open.answer(); same(open.ids()[0], 'ISS-031', 'Закрытая заявка ушла из отбора «Открыта».'); ok(document.activeElement === open.button('ISS-031'), 'Строка с фокусом исчезла: фокус на соседней.');
    },
    create: async solution => {
      const view = await desk(solution, '/issues?sort=title&dir=asc'), button = await view.create(); same([view.opened(), view.text('h1'), await (await view.dialog()).getTitleText()], [1, 'Очередь заявок', 'Новая заявка'], 'Открылось окно с заголовком.'); same(document.activeElement?.id, 'title', 'Фокус сразу в названии.');
      await view.press('Создать'); same([view.writes(), view.problems()[0]], [[], 'Не меньше 3 символов.'], 'Пустую форму сервер не увидит.'); await view.write('#title', '  Настроить экран  '); await view.press('Создать'); same([view.writes(), view.body()], [['POST /api/issues'], { title: 'Настроить экран', description: '', priority: 'MEDIUM' }], 'Ушёл один POST с черновиком.');
      const submit = view.inside('button[type=submit]'); same([view.opened(), submit.getAttribute('aria-disabled'), submit.disabled, document.querySelectorAll('mat-dialog-container mat-progress-bar').length], [1, 'true', false, 1], 'Пока сервер не ответил: окно открыто, полоса видна, кнопка aria-disabled="true", но не disabled.'); await view.press('Создать'); same(view.writes().length, 1, 'Второе нажатие запроса не отправляет.');
      await view.key(document.body, 'Escape', { keyCode: 27 }); await view.now(); await view.press('Отмена'); same([view.opened(), view.person.questions], [1, 0], 'Во время записи окно не закрывается ничем.');
      const reads = view.reads(); await view.answer(); same([view.opened(), view.message(), view.reads(), view.params()], [0, ['ISS-033 создана', null, 5000], reads + 1, { sort: 'title', dir: 'asc' }], 'Создана: окно закрыто, сообщение, список перечитан по тому же адресу.'); await view.answer(); ok(document.activeElement === button, 'Фокус вернулся на «Новая заявка».');
    },
    refused: async solution => {
      const view = await desk(solution); await view.create(); await view.write('#title', 'Подсказать номер телефона поддержки'); await view.press('Создать'); await view.answer(request => request.fail(400, 'Проверьте поля.', { title: ['Заявка с таким названием уже есть.'], priority: ['Срочность недоступна.'] }));
      same([view.opened(), view.problems()[0], view.inside('#title').value, document.activeElement?.id], [1, 'Заявка с таким названием уже есть.', 'Подсказать номер телефона поддержки', 'title'], 'Отказ: окно открыто, причина у поля, набранное на месте, фокус в поле.'); same(view.inside('.failed').textContent.trim(), 'Срочность недоступна.', 'Причина, которой нет места у полей, — в .failed.');
      await view.write('#title', 'Другое название'); await view.press('Создать'); same(document.querySelectorAll('mat-dialog-container .failed').length, 0, 'Новая отправка убирает прежнюю причину.'); await view.answer(request => request.fail(503, 'Сервер перегружен.'));
      ok(view.inside('.failed').textContent.includes('Не удалось узнать, создана ли заявка.') && view.inside('.failed').getAttribute('role') === 'alert', 'Ответ 503: неизвестно, создана ли заявка. Так и скажите, role="alert".'); await view.press('Создать'); await view.answer(); same([view.opened(), view.writes().length], [0, 3], 'Повтор удался.');
    },
    edit: async solution => {
      const view = await desk(solution); await view.choose('ISS-031', 'Изменить…'); ok((await (await view.dialog()).getTitleText()).includes('ISS-031'), 'В заголовке окна номер заявки.'); same(view.inside('#title').value, 'Подсказать номер телефона поддержки', 'Форма заполнена заявкой.');
      const reads = view.reads(); await view.press('Сохранить'); same([view.opened(), view.writes(), view.reads()], [0, [], reads], 'Ничего не изменили: окно закрылось без запросов.');
      await view.choose('ISS-031', 'Изменить…'); await view.write('#title', 'Телефон поддержки'); await view.press('Сохранить'); same([view.writes(), view.body()], [['PATCH /api/issues/ISS-031'], { title: 'Телефон поддержки' }], 'PATCH только с изменённым.'); await view.answer(request => request.fail(500, 'Сбой.')); ok(view.inside('.failed').textContent.includes('Не удалось узнать, сохранены ли изменения.'), 'Итог правки неизвестен: текст другой, повтор безопасен.');
      await view.press('Сохранить'); await view.answer(request => request.fail(404, 'Заявка не найдена.')); same(view.inside('.failed').textContent.trim(), 'Заявка не найдена.', 'Точный отказ сервера показан его словами.');
      await view.press('Сохранить'); await view.answer(); same(view.message(), ['ISS-031 сохранена', null, 5000], 'Сохранено.'); const button = view.button('ISS-031'); ok(document.activeElement === button, 'Фокус вернулся на «Действия с ISS-031».');
      await view.answer(); ok(view.row('ISS-031').textContent.includes('Телефон поддержки'), 'В перечитанном списке новое название.'); ok(document.activeElement === view.button('ISS-031') && view.button('ISS-031') === button, 'Список перечитан, а строка осталась той же, и фокус на ней: таблице нужен trackBy.');
    },
    leave: async solution => {
      const view = await desk(solution); await view.create(); await view.key(document.body, 'Escape', { keyCode: 27 }); await view.now(); same([view.opened(), view.person.questions], [0, 0], 'Пустая форма закрывается без вопроса.');
      for (const how of ['Escape', 'Отмена', 'мимо окна']) {
        await view.create(); await view.write('#title', 'Черновик'); view.person.questions = 0; view.person.leaving = false; const close = async () => { if (how === 'Escape') await view.key(document.body, 'Escape', { keyCode: 27 }); else if (how === 'Отмена') await view.press(how); else await view.click(document.querySelector('.cdk-overlay-backdrop')); await view.now(); };
        await close(); same([view.opened(), view.person.questions], [1, 1], `${how}: набранное не сохранено — один вопрос, ответ «нет» оставляет окно.`); same(view.inside('#title').value, 'Черновик', 'Текст на месте.'); view.person.leaving = true; await close(); same([view.opened(), view.writes()], [0, []], `${how}: ответ «да» закрывает окно без запроса.`);
      }
    },
    remove: async solution => {
      const view = await desk(solution); await view.choose('ISS-031', 'Удалить…'); same(await (await view.dialog()).getRole(), 'alertdialog', 'Сначала вопрос.'); await view.press('Отмена'); same([view.writes(), document.activeElement === view.button('ISS-031')], [[], true], '«Отмена» ничего не удаляет, фокус вернулся.');
      await view.choose('ISS-031', 'Удалить…'); await view.press('Удалить'); view.button('ISS-031').focus(); await view.answer(); same([view.writes(), view.ids().includes('ISS-031'), view.message()], [['DELETE /api/issues/ISS-031'], false, ['ISS-031 удалена', null, 5000]], 'Строка исчезла сразу после ответа.'); ok(document.activeElement === view.button('ISS-030'), 'Фокус на соседней строке.');
      await view.answer(); same([view.ids().length, view.ids().at(-1), await (await view.paginator()).getRangeLabel()], [10, 'ISS-022', '1–10 из 31'], 'Список перечитан: на свободное место приехала следующая заявка.'); ok(document.activeElement === view.button('ISS-030'), 'Фокус пережил и это.');
      await view.choose('ISS-029', 'Удалить…'); await view.press('Удалить'); await view.answer(request => request.fail(503, 'Сервер перегружен.')); same([view.ids().includes('ISS-029'), view.message()], [true, ['ISS-029: Сервер перегружен.', 'Повторить', 0]], 'Отказ: строка на месте, причина ждёт ответа.');
    },
    last: async solution => {
      const { startingIssues } = await import('./server.mjs'), view = await desk(solution, '/issues?page=3&size=5', { issues: startingIssues().slice(0, 11) }); same(view.ids(), ['ISS-001'], 'На третьей странице одна заявка.'); await view.choose('ISS-001', 'Удалить…'); await view.press('Удалить'); await view.answer(); await view.now();
      same([view.address().page, view.params().size], ['2', '5'], 'Удалили последнюю строку последней страницы: показана предыдущая.'); await view.answer(); same([view.ids().length, await (await view.paginator()).getRangeLabel()], [5, '6–10 из 10'], 'Строки на экране, пустой страницы нет.');
      const far = await desk(solution, '/issues?page=99&size=25'); await far.now(); same(far.address().page, '2', 'Страница 99 из адреса: показана последняя, вторая.'); await far.back(); ok(!/page=99/.test(far.url()), 'Несуществующая страница не остаётся в истории.');
    },
    narrow: async solution => {
      const view = await desk(solution, '/issues', { width: 390 }), columns = await view.columns(); same(Object.keys(columns), ['title', 'status', 'actions'], 'Экран 390: три колонки.'); ok(/Высокая/.test(columns.title.cells[0]) && /\d\d\.10\.2026/.test(columns.title.cells[0]), 'Срочность и дата не пропали: они под названием.');
      await view.resize(1200); same(Object.keys(await view.columns()), ['title', 'status', 'priority', 'created', 'actions'], 'Экран стал шире: пять колонок без перезагрузки.'); same(view.reads(), 1, 'Ширина экрана не повод для нового запроса.');
      const column = selector => { let block = view.find(selector); while (block && !block.parentElement?.classList.contains('row')) block = block.parentElement; if (!block) throw new Error(`${selector} стоит вне сетки: нужны .row и .col-…`); return block; }; ok(parts(column('#q'), 1200) + parts(column('#status'), 1200) <= 12, 'Экран 1200: поиск и статус в одной строке.'); same([parts(column('#q'), 390), parts(column('#status'), 390)], [12, 12], 'Экран 390: друг под другом.');
    },
    ...specSuite({
      exercise: 'w12-workshop-ex1', spec: 'issue-desk.spec.ts', minimum: 2,
      broken: {
        request: ['«Закрыть» отправляет PATCH со статусом DONE.', 'parts/issues.ts', "{ status: 'DONE' }", "{ status: 'OPEN' }"],
        reload: ['после «Закрыть» список перечитан.', 'issue-desk.ts', '`${issue.id} закрыта`); this.reload(); }', '`${issue.id} закрыта`); }'],
      },
    }),
  }, 'issue-desk.ts', ['issue-desk.ts', 'issue-desk.html', 'issue-desk.scss', 'issue-dialog.ts', 'issue-dialog.html', 'issue-desk.spec.ts'], { library: ['routes.ts', 'parts/icons.ts', 'parts/paginator-ru.ts', 'parts/questions.ts'], timeoutMs: 60000 }),
};
