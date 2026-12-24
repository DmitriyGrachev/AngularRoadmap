import { need, ok, same, tick } from './define.mjs';
import { component, render, sourceOf } from './render.mjs';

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
};
