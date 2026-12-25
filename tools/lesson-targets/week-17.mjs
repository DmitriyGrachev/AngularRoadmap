import { violations } from './axe.mjs';
import { need, same } from './define.mjs';
import { component, emitted, render } from './render.mjs';

const PURCHASE = Object.freeze({ title: 'Рабочее место', items: Object.freeze([
  { id: 'a', name: 'Монитор', quantity: 2, price: 18900 }, { id: 'b', name: 'Кабель', quantity: 3, price: 650 }, { id: 'c', name: 'Мышь', quantity: 1, price: 1200 },
].map(Object.freeze)) });
const only = (...ids) => ({ ...PURCHASE, items: PURCHASE.items.filter(({ id }) => ids.includes(id)) });

function purchase(solution, value = PURCHASE) {
  need(solution, 'createPurchaseForm', 'fill', 'addItem', 'moveItem', 'hasChanges', 'draftOf'); const form = solution.createPurchaseForm(); solution.fill(form, value);
  const { items } = form.controls, field = (index, name) => { const control = items.at(index)?.controls?.[name]; if (!control) throw new Error(`В форме нет поля items[${index}].${name}.`); return control; };
  return { form, items, field, ids: () => form.getRawValue().items.map(({ id }) => id), errors: () => Object.keys(items.errors ?? {}).sort(), type(index, name, text) { const control = field(index, name); control.setValue(text); control.markAsDirty(); } };
}

/** The editor on the page. Rows are read from the screen, never from the form. */
async function editor(solution, value = PURCHASE) {
  need(solution, 'PurchaseEditor'); const view = await render(solution.PurchaseEditor, { inputs: { purchase: value } }), sent = emitted(view, 'saved'), row = index => view.all('.item')[index];
  const digits = text => Number(text.replace(/\D/g, '')), inRow = (index, selector) => { const found = row(index)?.querySelector(selector); if (!found) throw new Error(`В строке ${index + 1} нет ${selector}. Строк на экране: ${view.all('.item').length}.`); return found; };
  return Object.assign(view, {
    sent, inRow, names: () => view.all('.item .name').map(({ value }) => value), sums: () => view.all('.item .sum').map(({ textContent }) => digits(textContent)), total: () => digits(view.text('.total')),
    async enter(index, selector, text) { const field = inRow(index, selector); field.focus(); await view.type(field, text); field.dispatchEvent(new Event('blur')); await view.stable(); },
    /** Presses a button of a row the way a person does: the button gets the focus first. */
    async press(index, selector) { const button = index === null ? view.find(selector) : inRow(index, selector); button.focus(); await view.click(button); },
    focus: () => { const element = document.activeElement, item = element.closest('.item'); return element === document.body ? 'нигде' : `${['name', 'quantity', 'price', 'up', 'down', 'remove', 'add', 'list-error', 'save'].find(name => element.classList.contains(name)) ?? element.id}${item ? ` ${view.all('.item').indexOf(item) + 1}` : ''}`; },
    wrong: () => view.all('.item').map(item => [...item.querySelectorAll('[aria-invalid=true]')].map(field => field.className.split(' ')[0]).join('+')), told: () => view.all('.item .error').map(({ textContent }) => textContent.trim() !== ''),
  });
}

export const week17 = {
  'w17-01-ex1': component({
    fill: async solution => {
      const { form, items, ids } = purchase(solution); same([form.getRawValue(), form.dirty, form.touched, form.valid], [PURCHASE, false, false, true], 'В форме ровно эта закупка, и её ещё никто не трогал.');
      items.removeAt(0); form.markAllAsTouched(); form.markAsDirty(); solution.fill(form, PURCHASE); same([ids(), form.dirty, form.touched], [['a', 'b', 'c'], false, false], 'Повторный fill возвращает и строки, и нетронутость.');
      solution.fill(form, only('b')); same(form.getRawValue(), only('b'), 'Строк стало меньше: лишних в форме не осталось.');
      same(form.controls.items === items, true, 'Список в форме тот же самый: подписки на него не должны осиротеть.');
    },
    rows: async solution => {
      const { form, items, ids, field } = purchase(solution); solution.addItem(form); same(form.getRawValue().items.at(-1), { id: null, name: '', quantity: 1, price: null }, 'Новая строка — в конце, без номера, количество 1.');
      const mouse = items.at(2); field(2, 'name').markAsTouched(); solution.moveItem(form, 2, 0); same([ids(), items.at(0) === mouse, field(0, 'name').touched], [['c', 'a', 'b', null], true, true], 'Переставили контрол строки, а не её значения: отметка «трогали» переехала вместе с ним.');
      solution.moveItem(form, 0, 2); same(ids(), ['a', 'b', 'c', null], 'Вниз — так же, как вверх.'); solution.moveItem(form, 0, -1); solution.moveItem(form, 3, 4); same(ids(), ['a', 'b', 'c', null], 'Дальше края двигать некуда: порядок прежний.');
    },
    rules: async solution => {
      const { form, field, errors, type } = purchase(solution), bad = (name, ...values) => values.filter(value => { field(0, name).setValue(value); return field(0, name).valid; });
      same([bad('name', '', '   '), bad('quantity', null, 0, 1000, 1.5, -1), bad('price', null, -1, 0.5, 1_000_001)], [[], [], []], 'Эти значения поле должно отклонить, а оно приняло.');
      type(0, 'name', 'Монитор'); type(0, 'quantity', 1); type(0, 'price', 0); same([form.valid, errors()], [true, []], 'Всё исправлено, бесплатный монитор — не ошибка.'); form.controls.title.setValue('  '); same(form.valid, false, 'Название закупки из одних пробелов — пустое.');
    },
    neighbours: async solution => {
      const { form, items, errors, type, ids } = purchase(solution); type(2, 'name', '  монитор '); same([errors(), form.valid], [['repeated'], false], 'Название повторилось: регистр и пробелы по краям не важны.');
      type(0, 'name', 'Телевизор'); same([errors(), form.valid], [[], true], 'Исправили первую строку — повтора больше нет ни у кого.'); type(1, 'name', 'Монитор'); type(2, 'name', 'Монитор'); items.removeAt(1); same([errors(), ids()], [[], ['a', 'c']], 'Удалили одну из двух — повтора нет.');
      const other = purchase(solution, only('a')); other.items.removeAt(0); same([other.errors(), other.form.valid], [['empty'], false], 'Пустую закупку отправлять незачем.'); solution.addItem(other.form); solution.addItem(other.form); same(other.errors(), [], 'Два пустых названия — не повтор: их ещё не написали.');
      const dear = purchase(solution); dear.type(0, 'quantity', 5); same([dear.errors(), dear.form.valid], [[], true], `Сумма ${5 * 18900 + 1950 + 1200} ещё меньше предела.`); dear.type(2, 'quantity', 3); same([dear.errors(), dear.form.valid], [['limit'], false], 'Сумма больше LIMIT: каждая строка верна, а список нет.');
    },
    changes: async solution => {
      const { form, items, type } = purchase(solution), changed = () => solution.hasChanges(form, PURCHASE); same(changed(), false, 'Только что открыли.');
      type(1, 'price', 700); const typed = changed(); type(1, 'price', 650); same([typed, changed()], [true, false], 'Изменили и вернули: терять нечего, хотя dirty остался.');
      solution.addItem(form); const added = changed(); items.removeAt(3); same([added, changed()], [true, false], 'Добавили строку и убрали.'); solution.moveItem(form, 0, 1); same(changed(), true, 'Порядок тоже важен.'); solution.moveItem(form, 1, 0);
      items.removeAt(1); same(changed(), true, 'Удалили строку: dirty об этом молчит, а человек потеряет работу.');
    },
    draft: async solution => {
      const { form, items, type } = purchase(solution); solution.addItem(form); type(3, 'name', '  Стул '); type(3, 'price', 5400); solution.moveItem(form, 3, 0); items.removeAt(2); form.controls.title.setValue(' Стол и стул ');
      same(solution.draftOf(form), { title: 'Стол и стул', items: [{ id: null, name: 'Стул', quantity: 1, price: 5400 }, PURCHASE.items[0], PURCHASE.items[2]] }, 'Черновик: порядок экрана, номер есть только у прежних строк, пробелы по краям убраны.');
    },
    screen: async solution => {
      const view = await editor(solution); same([view.find('#title').value, view.names(), view.sums(), view.total()], [PURCHASE.title, ['Монитор', 'Кабель', 'Мышь'], [37800, 1950, 1200], 40950], 'Закупка на экране: строки, их суммы и итог.');
      same(view.texts('.item legend'), ['Строка 1', 'Строка 2', 'Строка 3'], 'Строки подписаны: без этого диктор трижды прочтёт «Название».'); same(view.all('.item').map(item => [item.querySelector('.up').disabled, item.querySelector('.down').disabled]), [[true, false], [false, false], [false, true]], 'Край: двигать дальше некуда.');
      await view.enter(1, '.quantity', '10'); same([view.sums(), view.total()], [[37800, 6500, 1200], 45500], 'Суммы меняются вместе с вводом.'); await view.enter(1, '.price', ''); same([view.sums(), view.total()], [[37800, 0, 1200], 39000], 'Пустая цена — ноль, а не NaN.');
      await view.set({ purchase: only('c') }); same([view.names(), view.total()], [['Мышь'], 1200], 'Пришла другая закупка: строки и итог её.');
    },
    place: async solution => {
      const view = await editor(solution), [first, second] = view.all('.item .name'); await view.press(0, '.remove'); same([view.names(), view.all('.item .name')[0] === second, first.isConnected], [['Кабель', 'Мышь'], true, false], 'Удалили первую: остались прежние элементы второй и третьей, а не первые два с чужими значениями. За кем следит track?');
      const last = view.all('.item .name')[1]; await view.press(1, '.up'); same([view.names(), view.all('.item .name')[0] === last], [['Мышь', 'Кабель'], true], 'Строка переехала вместе со своим полем.');
    },
    focus: async solution => {
      const view = await editor(solution); await view.press(null, '.add'); same([view.names().length, view.focus()], [4, 'name 4'], 'Добавили строку: можно сразу печатать.'); await view.press(3, '.up'); same(view.focus(), 'up 3', 'Подняли: фокус на той же кнопке, её нажмут ещё раз.');
      await view.press(2, '.up'); await view.press(1, '.up'); same(view.focus(), 'down 1', 'Выше некуда: кнопка выключена, фокус на соседней.'); await view.press(0, '.down'); same(view.focus(), 'down 2', 'Опустили: фокус переехал со строкой.');
      await view.press(1, '.remove'); same(view.focus(), 'name 2', 'Удалили: фокус на строке, вставшей на это место.'); await view.press(2, '.remove'); same(view.focus(), 'name 2', 'Удалили последнюю: фокус на новой последней.');
      await view.press(1, '.remove'); await view.press(0, '.remove'); same([view.names(), view.focus()], [[], 'add'], 'Строк нет: фокус на «Добавить строку».');
    },
    moved: async solution => {
      const view = await editor(solution); same([view.find('.moved').getAttribute('role'), view.text('.moved')], ['status', ''], 'Место для сообщения есть заранее и пустое: иначе диктор его не прочтёт.'); await view.press(2, '.up'); same(view.text('.moved'), 'Мышь: место 2 из 3', 'Глазами видно, что строка переехала. Остальным об этом говорят.');
    },
    errors: async solution => {
      const view = await editor(solution); await view.press(null, '.add'); same(view.wrong(), ['', '', '', ''], 'Строка только что появилась, ругать рано.'); await view.enter(3, '.name', ''); same([view.wrong(), view.told()], [['', '', '', 'name'], [false, false, false, true]], 'Вышли из пустого поля: ошибка у него и текст в его строке.');
      await view.enter(3, '.name', 'мышь'); same([view.wrong(), view.told()], [['', '', 'name', 'name'], [false, false, true, true]], 'Повтор отмечен в обеих строках: иначе вторую ищут глазами.'); await view.enter(2, '.name', 'Коврик'); same([view.wrong(), view.told()], [['', '', '', ''], [false, false, false, false]], 'Исправили одну — отметки сняты с обеих.');
      await view.enter(1, '.quantity', '0'); same(view.wrong(), ['', 'quantity', '', ''], 'Количество 0.'); same(await violations(view.element), [], 'Нарушения доступности.');
    },
    submit: async solution => {
      const view = await editor(solution); await view.press(null, '.add'); await view.enter(3, '.name', 'Стул'); await view.press(null, '.save'); same([view.sent, view.wrong(), view.focus()], [[], ['', '', '', 'price'], 'price 4'], 'Цены нет: ничего не ушло, фокус на первом неверном поле.');
      await view.enter(3, '.price', '5400'); await view.press(null, '.save'); same(view.sent, [{ title: PURCHASE.title, items: [...PURCHASE.items, { id: null, name: 'Стул', quantity: 1, price: 5400 }] }], 'Всё верно: saved с черновиком.');
      await view.enter(0, '.quantity', '6'); same([view.all('.list-error').length, view.wrong().join('')], [1, ''], 'Сумма больше предела: строки не виноваты, ошибка под списком.'); await view.press(null, '.save'); same([view.sent.length, view.focus()], [1, 'list-error'], 'Все поля верны, а список нет: фокус на .list-error.');
      const empty = await editor(solution, only('a')); await empty.press(0, '.remove'); same(empty.all('.list-error').length, 1, 'Строк не осталось: .list-error.');
    },
    undo: async solution => {
      const view = await editor(solution), { component } = view; if (typeof component.hasChanges !== 'function') throw new Error('У PurchaseEditor нет метода hasChanges.');
      await view.press(1, '.remove'); await view.enter(0, '.name', ''); same(component.hasChanges(), true, 'Удалили строку: есть что терять.'); await view.press(null, '.undo'); same([view.names(), view.wrong(), component.hasChanges(), view.total()], [['Монитор', 'Кабель', 'Мышь'], ['', '', ''], false, 40950], '«Отменить правки» возвращает закупку целиком, удалённую строку тоже.');
    },
  }, 'purchase-editor.ts', ['purchase-form.ts', 'purchase-editor.ts']),
};
