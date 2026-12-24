import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { need, ok, same, tick } from './define.mjs';
import { component, emitted, render, sourceOf } from './render.mjs';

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
};
