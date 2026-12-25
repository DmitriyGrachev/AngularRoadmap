import { assertUiTypes } from '../type-check.mjs';
import { violations } from './axe.mjs';
import { need, same } from './define.mjs';
import { component, emitted, host, render } from './render.mjs';
import { server, startingLists } from './server.mjs';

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
  need(solution, 'PurchaseEditor'); const view = await render(solution.PurchaseEditor, { inputs: { purchase: value } });
  return onRows(view, { sent: emitted(view, 'saved') });
}
function onRows(view, more) {
  const row = index => view.all('.item')[index];
  const digits = text => Number(text.replace(/\D/g, '')), inRow = (index, selector) => { const found = row(index)?.querySelector(selector); if (!found) throw new Error(`В строке ${index + 1} нет ${selector}. Строк на экране: ${view.all('.item').length}.`); return found; };
  return Object.assign(view, {
    ...more, inRow, names: () => view.all('.item .name').map(({ value }) => value), sums: () => view.all('.item .sum').map(({ textContent }) => digits(textContent)), total: () => digits(view.text('.total')),
    async enter(index, selector, text) { const field = inRow(index, selector); field.focus(); await view.type(field, text); field.dispatchEvent(new Event('blur')); await view.stable(); },
    /** Presses a button of a row the way a person does: the button gets the focus first. */
    async press(index, selector) { const button = index === null ? view.find(selector) : inRow(index, selector); button.focus(); await view.click(button); },
    focus: () => { const element = document.activeElement, item = element.closest('.item'); return element === document.body ? 'нигде' : `${['name', 'quantity', 'price', 'up', 'down', 'remove', 'add', 'list-error', 'save'].find(name => element.classList.contains(name)) ?? element.id}${item ? ` ${view.all('.item').indexOf(item) + 1}` : ''}`; },
    wrong: () => view.all('.item').map(item => [...item.querySelectorAll('[aria-invalid=true]')].map(field => field.className.split(' ')[0]).join('+')), told: () => view.all('.item .error').map(({ textContent }) => textContent.trim() !== ''), notes: () => view.all('.item .error').map(({ textContent }) => textContent.trim()),
  });
}

const SERVED = startingLists().purchase;
/** Three rows as they went to the server, and what has become of them by the time of the answer. */
function lines(solution) {
  need(solution, 'remember', 'refuseRows'); const { form, items } = purchase(solution), sent = solution.remember(items.controls); if (!Array.isArray(sent)) throw new Error('remember возвращает массив строк.');
  return { form, items, sent, number(id, name) { solution.addItem(form); const row = items.at(-1); items.removeAt(items.length - 1); row.patchValue({ id, name }); return row; },
    refuse: errors => solution.refuseRows(items.controls, sent, errors, ['name', 'quantity', 'price']), marks: () => items.controls.map(({ controls }) => Object.fromEntries(Object.entries(controls).filter(([, { errors }]) => errors).map(([name, { errors }]) => [name, errors.server ?? 'правило']))) };
}
/** The page with the purchase already loaded. Every following answer is given by the check. */
async function page(solution) {
  need(solution, 'PurchasePage'); const api = await server({ hold: true }), view = onRows(await render(solution.PurchasePage, { providers: api.providers })); api.last().answer(); await view.stable();
  /** The last save. */
  const put = () => { const last = api.last(); if (last.method !== 'PUT') throw new Error('«Сохранить» нажали, а запрос PUT /api/purchase не ушёл.'); return last; };
  return { view, api, put, state: () => view.text('.state'), failed: () => view.texts('.failed').join(' '), async enter(index, name, quantity, price) { await view.enter(index, '.name', name); await view.enter(index, '.quantity', quantity); await view.enter(index, '.price', price); } };
}

/** The learner's directive on a plain input with a real FormControl. */
async function durationField(solution, value = null, rules = () => null, { state = value } = {}) {
  need(solution, 'DurationInput'); const forms = await import('@angular/forms'), control = new forms.FormControl(state, rules(forms)), view = await host('<input durationInput [formControl]="control" />', { imports: [solution.DurationInput, forms.ReactiveFormsModule], fields: { control } });
  return { control, view, input: view.find('input') };
}
async function prioritySwitch(solution, value) {
  need(solution, 'PrioritySwitch'); const forms = await import('@angular/forms'), control = new forms.FormControl(value), view = await host('<priority-switch aria-label="Срочность" [formControl]="control" /><button type="button">Дальше</button>', { imports: [solution.PrioritySwitch, forms.ReactiveFormsModule], fields: { control } });
  const radios = () => view.all('priority-switch input[type=radio]'); return { control, view, radios, chosen: () => radios().filter(({ checked }) => checked).map(radio => radio.closest('label').textContent.trim()) };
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
      type(1, 'name', ' Кабель '); same(changed(), false, 'Пробелы по краям сервер всё равно не увидит: это не правка.'); solution.addItem(form); const added = changed(); items.removeAt(3); same([added, changed()], [true, false], 'Добавили строку и убрали.'); solution.moveItem(form, 0, 1); same(changed(), true, 'Порядок тоже важен.'); solution.moveItem(form, 1, 0);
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
  'w17-02-ex1': component({
    remember: async solution => {
      const { items, sent, number } = lines(solution); items.at(0).controls.name.setValue('Проектор'); same([sent.map(({ row }) => items.controls.indexOf(row)), sent[0]?.values?.name, sent.length], [[0, 1, 2], 'Монитор', 3], 'Запомнены сами строки и значения, с которыми их отправили.');
      items.removeAt(1); items.push(number(null, 'Стул')); const [mouse] = [items.at(1)]; items.removeAt(1); items.insert(0, mouse);
      need(solution, 'numberRows'); solution.numberRows(sent, [{ id: 'x' }, { id: 'y' }, { id: 'z' }]); same(items.getRawValue().map(({ id, name }) => [id, name]), [['z', 'Мышь'], ['x', 'Проектор'], [null, 'Стул']], 'Номер получает та строка, которую отправили, где бы она ни стояла. Добавленная позже — ничего.');
    },
    places: async solution => {
      const { items, sent, refuse, marks } = lines(solution), [monitor, , mouse] = items.controls; items.removeAt(2); items.insert(0, mouse); same([refuse({ 'items[0].quantity': ['Много.', 'Очень.'], 'items[2].name': ['Нельзя.'] }), marks()], [{ placed: 2, homeless: [] }, [{ name: 'Нельзя.' }, { quantity: 'Много. Очень.' }, {}]], 'Мышь подняли наверх, а отказ пришёл по отправленным местам.');
      const moved = lines(solution); moved.items.removeAt(0); same([moved.refuse({ 'items[0].quantity': ['Много.'], 'items[1].quantity': ['Мало.'] }), moved.marks()], [{ placed: 1, homeless: [] }, [{ quantity: 'Мало.' }, {}]], 'Первую строку удалили: её отказ никому, отказ второй — строке, которая теперь первая.');
      const typed = lines(solution); typed.items.at(1).controls.quantity.setValue(7); same([typed.refuse({ 'items[1].quantity': ['Много.'], 'items[1].name': ['Нельзя.'] }), typed.marks()], [{ placed: 1, homeless: [] }, [{}, { name: 'Нельзя.' }, {}]], 'Количество успели исправить: старый отказ не о нём. Название прежнее, и его отказ в силе.'); same([monitor.parent !== null, sent.length], [true, 3]);
    },
    homeless: async solution => {
      const { refuse, marks, items } = lines(solution); same(refuse({ budget: ['Лимит.'], items: ['Список.'], 'items[0].id': ['Номер.'], 'items[9].name': ['Девятая.'], 'items[1].name.first': ['Глубже.'], 'Xitems[1].name': ['Похоже.'] }), { placed: 0, homeless: ['Лимит.', 'Список.', 'Номер.', 'Девятая.', 'Глубже.', 'Похоже.'] }, 'Всё, чему нет места на экране, должно вернуться странице: иначе человек не узнает, почему не сохранилось.');
      same(marks(), [{}, {}, {}], 'У полей ошибок нет.'); items.removeAt(0); same(refuse({ 'items[0].id': ['Номер.'] }), { placed: 0, homeless: [] }, 'Удалённой строки нет и на форме: говорить не о чем.');
    },
    forget: async solution => {
      need(solution, 'forgetRefusals', 'refuseField'); const { form, items, marks } = lines(solution); items.at(0).controls.price.setValue(-1); same([solution.refuseField(form.controls.title, PURCHASE.title, ['Занято.']), solution.refuseField(items.at(1).controls.name, 'Кабель', ['Нельзя.']), form.controls.title.errors], [true, true, { server: 'Занято.' }], 'refuseField ставит { server: текст }.');
      solution.forgetRefusals(form); same([form.controls.title.errors, marks().map(errors => Object.keys(errors))], [null, [['price'], [], []]], 'Сняты только ошибки сервера, правила полей остались в силе.');
    },
    saves: async solution => {
      const { view, api, put, enter, state } = await page(solution); same([state(), view.find('.save').getAttribute('aria-disabled')], ['Всё сохранено.', 'false'], 'Только что загрузили.'); await view.press(null, '.add'); await enter(3, 'Стул', '1', '5400'); same(state(), 'Есть несохранённые правки.', 'Добавили строку и заполнили её.');
      await view.press(null, '.save'); same([put().path, put().body], ['/api/purchase', { title: SERVED.title, items: [...SERVED.items, { id: null, name: 'Стул', quantity: 1, price: 5400 }] }], 'Ушёл весь список.');
      same([state(), view.find('.save').getAttribute('aria-disabled'), view.find('.save').disabled, view.focus()], ['Сохраняем…', 'true', false, 'save'], 'Запрос идёт: кнопка выключена через aria-disabled, фокус на ней.'); await view.press(null, '.save'); same(api.requests.length, 2, 'Второй запрос, пока идёт первый, не нужен.');
      put().answer(); await view.stable(); same(state(), 'Всё сохранено.', 'Сервер ответил.'); await view.enter(3, '.quantity', '2'); await view.press(null, '.save'); same(put().body.items.at(-1), { id: 'i-4', name: 'Стул', quantity: 2, price: 5400 }, 'Второе сохранение: у стула уже есть номер. Без него сервер удалил бы эту строку и создал другую.');
    },
    editing: async solution => {
      const { view, put, enter, state } = await page(solution); await view.press(null, '.add'); await enter(3, 'Стул', '1', '5400'); await view.press(null, '.save'); const fields = view.all('.item .name');
      await view.press(3, '.up'); await view.enter(0, '.quantity', '1'); await view.press(null, '.add'); const field = view.inRow(4, '.name'); await view.type(field, 'Лам'); put().answer(); await view.stable();
      same([view.names(), view.inRow(0, '.quantity').value, state()], [['Монитор', 'Кабель', 'Стул', 'Мышь', 'Лам'], '1', 'Есть несохранённые правки.'], 'Набранное за время запроса осталось.'); same([view.all('.item .name').includes(fields[0]), document.activeElement === field], [true, true], 'Элементы строк прежние, курсор там, где человек печатал.');
      await view.type(field, 'Лампа'); await view.enter(4, '.price', '900'); await view.press(null, '.save'); same(put().body.items.map(({ id }) => id), ['i-1', 'i-2', 'i-4', 'i-3', null], 'Номер достался стулу, хотя его успели поднять.');
    },
    base: async solution => {
      const { view, put, enter, state } = await page(solution); await view.press(null, '.add'); await enter(3, ' Стул ', '1', '5400'); await view.press(1, '.remove'); await view.press(null, '.save'); put().answer(); await view.stable(); same(state(), 'Всё сохранено.', 'Сервер убрал пробелы по краям: это не правка человека.');
      await view.press(0, '.remove'); await view.press(null, '.undo'); same([view.names(), state()], [['Монитор', 'Мышь', 'Стул'], 'Всё сохранено.'], '«Отменить правки» возвращает последнее сохранённое, а не то, что загрузили утром.');
    },
    refusal: async solution => {
      const { view, put, failed } = await page(solution); await view.enter(0, '.quantity', '4'); await view.press(null, '.save'); await view.press(2, '.up'); await view.press(1, '.up'); put().answer(); await view.stable();
      same([view.names(), view.wrong(), view.notes(), failed()], [['Мышь', 'Монитор', 'Кабель'], ['', 'quantity', ''], ['', 'У поставщика осталось только 3.', ''], 'Проверьте отмеченные поля.'], 'Пока ждали, мышь подняли. Отказ о мониторе нашёл монитор.'); same(await violations(view.element), [], 'Нарушения доступности.');
      await view.enter(1, '.quantity', '3'); same(view.wrong(), ['', '', ''], 'Исправили — ошибки нет.'); await view.press(null, '.save'); same([failed(), put().body.items[1].quantity], ['', 3], 'Новый запрос, прежний отказ со страницы ушёл.'); put().fail(400, 'Проверьте поля.', { title: ['Такая закупка уже есть.'] }); await view.stable(); same([view.text('#title-error'), view.find('#title').getAttribute('aria-invalid')], ['Такая закупка уже есть.', 'true'], 'Отказ о названии закупки.');
    },
    late: async solution => {
      const { view, put, failed, state } = await page(solution); await view.enter(0, '.quantity', '4'); await view.press(null, '.save'); await view.press(0, '.remove'); put().answer(); await view.stable();
      same([view.wrong(), failed(), state()], [['', ''], 'Пока сервер отвечал, строки изменились. Сохраните ещё раз.', 'Есть несохранённые правки.'], 'Монитор удалили: отмечать нечего, но закупка не сохранена, и сказать об этом нужно.');
    },
    neighbour: async solution => {
      const { view, api, put } = await page(solution); await view.enter(0, '.quantity', '4'); await view.press(null, '.save'); put().answer(); await view.stable(); await view.enter(0, '.name', 'Клавиатура'); await view.press(null, '.save');
      same([api.requests.length, put().body.items[0]], [3, { id: 'i-1', name: 'Клавиатура', quantity: 4, price: 18900 }], 'Исправили название, а не количество. Отказ о мониторах к клавиатурам не относится: решать снова серверу.'); put().answer(); await view.stable(); await view.enter(0, '.price', ''); await view.press(null, '.save'); same([api.requests.length, view.wrong()], [3, ['price', '', '']], 'Свои правила при этом работают.');
    },
    general: async solution => {
      const { view, put, failed } = await page(solution); await view.enter(0, '.price', '44000'); await view.press(null, '.save'); put().answer(); await view.stable(); same([view.wrong(), failed()], [['', '', ''], 'У отдела осталось 90 000 ₽ на этот месяц.'], 'Поля budget на форме нет: текст показывает страница.');
      await view.press(null, '.save'); put().fail(400, 'Проверьте поля.', { budget: ['Лимит.'], 'items[1].name': ['Нельзя.'] }); await view.stable(); same([view.wrong(), failed()], [['', 'name', ''], 'Лимит. Проверьте отмеченные поля.'], 'И общее, и у поля.'); await view.press(null, '.save'); put().answer({ status: 403, body: { message: 'Закупки закрыты до понедельника.' } }); await view.stable(); same(failed(), 'Закупки закрыты до понедельника.', 'Отказ без fieldErrors.');
    },
    unknown: async solution => {
      const { view, put, failed, state } = await page(solution), text = 'Не удалось узнать, сохранена ли закупка. Нажмите «Сохранить» ещё раз: повтор безопасен.'; await view.enter(1, '.quantity', '5'); await view.press(null, '.save'); put().offline(); await view.stable(); same([failed(), view.inRow(1, '.quantity').value, state()], [text, '5', 'Есть несохранённые правки.'], 'Связь оборвалась: набранное на месте.');
      await view.press(null, '.save'); put().answer({ status: 502, body: '<html>' }); await view.stable(); same(failed(), text, 'Страница прокси вместо ответа.'); await view.press(null, '.save'); put().answer(); await view.stable(); same([failed(), state()], ['', 'Всё сохранено.'], 'Повторили — сохранено.');
    },
    focus: async solution => {
      const { view, put } = await page(solution); await view.enter(0, '.quantity', '4'); await view.press(null, '.save'); put().answer(); await view.stable(); same(view.focus(), 'quantity 1', 'Человек ждал ответа у кнопки: фокус на отмеченном поле.');
      await view.press(null, '.save'); view.inRow(2, '.name').focus(); put().answer(); await view.stable(); same([view.focus(), view.wrong()], ['name 3', ['quantity', '', '']], 'Человек уже печатает в третьей строке: поле отмечено, но фокус из-под рук не забрали.');
    },
  }, 'purchase-page.ts', ['row-errors.ts', 'purchase-editor.ts', 'purchase-page.ts'], { library: ['purchase-form.ts'] }),
  'w17-03-ex1': component({
    types: (solution, context) => assertUiTypes(context, `
      import { readDuration } from './duration';
      const reading = readDuration('90');
      // @ts-expect-error непонятный текст минут не даёт: сначала спросите ok
      reading.minutes;
      if (reading.ok) { const minutes: number | null = reading.minutes; void minutes; }
    `),
    read: async solution => {
      need(solution, 'readDuration'); const minutes = text => { const reading = solution.readDuration(text); return reading.ok ? reading.minutes : 'непонятно'; }, all = (...texts) => Object.fromEntries(texts.map(text => [text, minutes(text)])), every = (value, ...texts) => Object.fromEntries(texts.map(text => [text, value]));
      const ninety = ['90', '90 мин', '90м', '1:30', '01:30', '1 ч 30 мин', '1ч30м', '1 Ч 30 МИН', ' 1,5 ч ', '1.5 ч']; same(all(...ninety), every(90, ...ninety), 'Всё это — девяносто минут.');
      same(all('2 ч', '0', '10:05', '1,33 ч', '0,5ч'), { '2 ч': 120, 0: 0, '10:05': 605, '1,33 ч': 80, '0,5ч': 30 }, 'Часы, ноль, двузначные часы, округление до минуты.'); same(all('', '   '), every(null, '', '   '), 'Пусто — это не ошибка, а отсутствие значения.');
      const strange = ['1:5', '1:75', '-5', 'ч', 'мин', 'полтора часа', '1:30:00', '1 ч 30 мин!', '90 90', '1,5', '1e2']; same(all(...strange), every('непонятно', ...strange), 'Не угадывайте: «1:5» — это и 1:05, и 1:50.');
    },
    format: async solution => {
      need(solution, 'formatDuration', 'readDuration'); same([90, 120, 45, 0, 61, 605, null].map(solution.formatDuration), ['1 ч 30 мин', '2 ч', '45 мин', '0 мин', '1 ч 1 мин', '10 ч 5 мин', ''], 'Минуты словами.');
      const lost = Array.from({ length: 1501 }, (_, minutes) => minutes).filter(minutes => solution.readDuration(solution.formatDuration(minutes)).minutes !== minutes); same(lost.slice(0, 5), [], 'Эти минуты после «напечатать и прочитать» изменились.');
    },
    shows: async solution => {
      const { control, input, view } = await durationField(solution, 90); same([input.value, control.dirty, control.touched, control.valid], ['1 ч 30 мин', false, false, true], 'Начальное значение формы видно, и форма нетронута.');
      control.setValue(45); same([input.value, control.dirty], ['45 мин', false], 'setValue: значение дала форма, а не человек.'); await view.type(input, 'что-то'); control.reset(120); same([input.value, control.dirty, control.errors], ['2 ч', false, null], 'reset убирает и непонятный текст, и его ошибку.'); control.reset(); same([input.value, control.errors], ['', null], 'Пустая форма — пустое поле.');
    },
    typing: async solution => {
      const { control, input, view } = await durationField(solution), seen = []; input.focus(); for (const text of ['1', '1:', '1:3', '1:30', '1:30 ']) { await view.type(input, text); seen.push([input.value, control.value]); }
      same(seen, [['1', 1], ['1:', null], ['1:3', null], ['1:30', 90], ['1:30 ', 90]], 'Пока человек печатает, форма узнаёт минуты сразу, а текст остаётся таким, каким его набрали.'); same([control.dirty, control.touched], [true, false], 'Набрал — dirty. Не вышел — не touched.');
      input.dispatchEvent(new Event('blur')); await view.stable(); same([input.value, control.value, control.touched], ['1 ч 30 мин', 90, true], 'Вышел — текст приведён к одному виду.');
    },
    unreadable: async solution => {
      const { control, input, view } = await durationField(solution, null, forms => forms.Validators.required); await view.type(input, 'полтора часа'); input.dispatchEvent(new Event('blur')); await view.stable();
      same([input.value, control.value, control.errors?.duration, control.valid], ['полтора часа', null, true, false], 'Непонятное: значения нет, ошибка duration, а текст остался. Стирать его нельзя: исправить легче, чем набрать заново.'); await view.type(input, ''); same([control.value, control.errors], [null, { required: true }], 'Пусто — это не «непонятно». Обязательно ли поле, решает форма.');
      const free = await durationField(solution); await free.view.type(free.input, '1:7'); same(free.control.valid, false, 'Поле необязательное, но «1:7» — не пустота: молча потерять набранное нельзя.'); await free.view.type(free.input, '1:70'); same([free.control.value, free.control.errors], [null, { duration: true }], '«1:70» — всё ещё непонятно.'); await free.view.type(free.input, '1:07'); same([free.control.value, free.control.errors], [67, null], 'Исправили.');
    },
    returned: async solution => {
      const { control, input, view } = await durationField(solution, 60); control.valueChanges.subscribe(minutes => { if (minutes !== 60) control.setValue(60); }); await view.type(input, '2 ч'); same([control.value, input.value], [60, '1 ч'], 'Форма в ответ на набранное вернула прежнее значение. Привязка [value] этого не заметит: для неё ничего не изменилось.');
    },
    disabled: async solution => {
      const { control, input } = await durationField(solution, 90); control.disable(); const off = input.disabled; control.enable(); same([off, input.disabled, input.value], [true, false, '1 ч 30 мин'], 'disable и enable формы видны на поле.');
      const late = await durationField(solution, 90, undefined, { state: { value: 90, disabled: true } }); same(late.input.disabled, true, 'Форма была выключена ещё до появления поля.');
    },
    switchShows: async solution => {
      const { control, radios, chosen, view } = await prioritySwitch(solution, 'HIGH'), group = view.find('priority-switch'); same([group.getAttribute('role'), view.all('priority-switch label').map(label => [label.textContent.trim(), label.querySelector('input')?.type])], ['radiogroup', [['Низкая', 'radio'], ['Средняя', 'radio'], ['Высокая', 'radio']]], 'Группа из трёх точек с подписями.');
      same([chosen(), control.dirty], [['Высокая'], false], 'Начальное значение отмечено, форма нетронута.'); control.setValue('LOW'); same([chosen(), control.dirty], [['Низкая'], false], 'Значение дала форма: это не правка человека.'); control.reset(null); same(chosen(), [], 'null: не отмечено ничего.');
      const { control: second, radios: others } = await prioritySwitch(solution, 'LOW'); same([new Set(radios().map(({ name }) => name)).size, radios()[0].name !== '', others().at(-1).name !== radios()[0].name, second.value], [1, true, true, 'LOW'], 'Имя name есть на самом элементе, у трёх точек одно, у соседнего переключателя другое. Без него стрелки не ходят по группе, а с общим два переключателя станут одним.');
    },
    switchChoice: async solution => {
      const { control, radios, chosen, view } = await prioritySwitch(solution, 'MEDIUM'); await view.click(radios()[2]); same([control.value, control.dirty, chosen()], ['HIGH', true, ['Высокая']], 'Выбор человека ушёл в форму.'); const seen = []; control.valueChanges.subscribe(value => seen.push(value)); await view.click(radios()[0]); control.setValue('MEDIUM'); same([seen, chosen()], [['LOW', 'MEDIUM'], ['Средняя']], 'Одно изменение — одно событие.');
    },
    switchLeave: async solution => {
      const { control, radios, view } = await prioritySwitch(solution, 'MEDIUM'), go = async (from, to) => { from.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: to })); from.dispatchEvent(new FocusEvent('blur', { relatedTarget: to })); await view.stable(); };
      await go(radios()[1], radios()[2]); same(control.touched, false, 'С точки на точку — ещё внутри.'); await go(radios()[2], view.find('button')); same(control.touched, true, 'Фокус ушёл из группы.'); control.markAsUntouched(); await go(radios()[2], null); same(control.touched, true, 'Ушёл в никуда: переключились на другое окно.');
      control.disable(); same(radios().map(({ disabled }) => disabled), [true, true, true], 'Форму выключили.'); control.enable(); same([radios().map(({ disabled }) => disabled), control.dirty], [[false, false, false], false], 'Включили обратно.');
    },
    together: async solution => {
      need(solution, 'TimeNote'); const view = await render(solution.TimeNote), input = view.find('.spent'); await view.type(input, 'час'); input.dispatchEvent(new Event('blur')); await view.stable(); same([view.text('#spent-error'), input.getAttribute('aria-invalid')], ['Не понимаю. Напишите «90», «1:30» или «1 ч 30 мин».', 'true'], 'Готовая форма time-note.ts с вашими полями.');
      same(await violations(view.element), [], 'Нарушения доступности.'); await view.click('.load'); same([input.value, view.all('priority-switch input').map(({ checked }) => checked)], ['1 ч 35 мин', [false, false, true]], '«Загрузить».');
    },
  }, 'duration-input.ts', ['duration.ts', 'duration-input.ts', 'priority-switch.ts'], { library: ['time-note.ts'] }),
};
