import { mock } from 'node:test';
import { frozen, loadFile, need, ok, runFile, same, sameText, target, thrown, tick } from './define.mjs';
import { openPage, viewOf } from './page.mjs';

const LONG = 'Скидка <img src="x" onerror="alert(1)"> не считается';
const rowIds = view => view.all('#issues li').map(item => item.dataset.id);
const rowOf = (view, id) => view.find(`#issues li[data-id="${id}"]`);

const two = () => frozen([{ id: '1', title: 'Письмо', status: 'OPEN' }, { id: '2', title: 'Кнопка', status: 'OPEN' }]);
const statuses = store => store.issues.map(issue => issue.status);

const titlesOf = view => view.all('#issues li').map(item => ['Не приходит письмо', 'Сменить логотип', 'Письмо уходит дважды', 'Долгий вход по утрам'].find(title => item.textContent.includes(title)) ?? item.textContent.replace(/\s+/g, ' ').trim());
const field = (form, name) => `#${form} [name="${name}"]`;

export const week03 = {
  'w3-01-ex1': target({
    'first-view': async page => {
      const view = await openPage(page);
      same(view.text('#status'), 'Открыта', 'Сразу после загрузки заявка открыта, а статус написан словом. Если она уже закрыта, проверьте, что addEventListener получает функцию, а не результат её вызова.');
      same([view.find('#complete').disabled, view.find('#reopen').disabled], [false, true], 'У открытой заявки доступна только кнопка «Завершить» (сравниваются disabled двух кнопок).');
      ok(!view.find('#card').classList.contains('done'), 'У открытой заявки нет класса done.');
    },
    complete: async page => {
      const view = await openPage(page);
      view.click('#complete');
      same(view.text('#status'), 'Закрыта', 'После нажатия «Завершить» нужен новый статус: обработчик меняет данные и вызывает render.');
      ok(view.find('#card').classList.contains('done'), 'Закрытая заявка получает класс done: classList.toggle(имя, условие).');
      same([view.find('#complete').disabled, view.find('#reopen').disabled], [true, false], 'После завершения доступна только кнопка «Вернуть в работу».');
    },
    reopen: async page => {
      const view = await openPage(page);
      for (let round = 0; round < 2; round += 1) { view.click('#complete'); view.click('#reopen'); }
      same(view.text('#status'), 'Открыта', 'Заявку можно закрыть и вернуть несколько раз.');
      ok(!view.find('#card').classList.contains('done'), 'После возврата класс done снимается.');
      same([view.find('#complete').disabled, view.find('#reopen').disabled], [false, true], 'После возврата снова доступна кнопка «Завершить».');
    },
    comment: async page => {
      const view = await openPage(page);
      same(view.text('#left'), 'Осталось символов: 100', 'Подпись есть ещё до ввода.');
      view.type('#comment', 'Проверил почту');
      same(view.text('#left'), 'Осталось символов: 86', 'Число обновляется при каждом изменении текста: событие input.');
      ok(!view.find('#left').classList.contains('warning'), 'Пока места много, предупреждения нет.');
      view.type('#comment', 'а'.repeat(90));
      ok(view.find('#left').classList.contains('warning'), 'Когда осталось 10 символов, нужен класс warning.');
      view.type('#comment', 'а'.repeat(89));
      ok(!view.find('#left').classList.contains('warning'), 'Если текст сократили, предупреждение снимается.');
      view.click('#complete');
      same(view.find('#comment').value.length, 89, 'Смена статуса не должна стирать набранный комментарий.');
    },
  }, { file: 'main.js', kind: 'page' }),

  'w3-02-ex1': target({
    loads: async page => {
      const view = await openPage(page);
      same(view.text('#result'), 'Не приходит письмо, Кнопка «Сохранить» молчит, Письмо уходит дважды, Проверить доставку', 'После загрузки видны все заявки. Если строка пуста, посмотрите, что вернул data.get(\'status\'): FormData ищет поле по name, а не по id.');
      same(view.text('#summary'), 'Найдено: 4', 'Рядом со списком показывается число найденных.');
    },
    'filter-status': async page => {
      const view = await openPage(page);
      view.choose('#status', 'DONE'); view.submit('#filters');
      same([view.text('#summary'), view.text('#result')], ['Найдено: 1', 'Кнопка «Сохранить» молчит'], 'После отправки формы остаются заявки выбранного статуса.');
    },
    'back-to-all': async page => {
      const view = await openPage(page);
      for (const status of ['DONE', 'OPEN', 'ALL']) { view.choose('#status', status); view.submit('#filters'); }
      same(view.text('#summary'), 'Найдено: 4', '«Все» возвращает полный список. Фильтруйте каждый раз от исходных данных и не записывайте результат на их место.');
    },
    search: async page => {
      const view = await openPage(page);
      view.type('#q', '  ПИСЬМО '); view.submit('#filters');
      same(view.text('#result'), 'Не приходит письмо, Письмо уходит дважды', 'Поиск не зависит от регистра и крайних пробелов.');
      view.choose('#status', 'DONE'); view.submit('#filters');
      same([view.text('#summary'), view.text('#result')], ['Заявок нет', ''], 'Статус и тема действуют вместе. Пустой результат объясняют словами.');
      view.type('#q', ''); view.submit('#filters');
      same(view.text('#summary'), 'Найдено: 1', 'Пустая тема ничего не ограничивает.');
    },
    labels: async page => {
      const view = await openPage(page);
      for (const [id, text] of [['status', 'Статус'], ['q', 'Тема']]) {
        const labels = [...view.find(`#${id}`).labels].map(label => label.textContent.trim());
        ok(labels.some(label => label.startsWith(text)), `У поля #${id} нет связанной подписи «${text}»: значение for подписи должно совпасть с id поля.`);
      }
    },
  }, { file: 'main.js', kind: 'page', editablePaths: ['index.html', 'main.js'] }),

  'w3-03-ex1': target({
    'text-only': async page => {
      const view = await openPage(page);
      same(rowIds(view), ['1', '2', '3', '4'], 'Каждая заявка — элемент li с data-id (element.dataset.id = issue.id), порядок исходный.');
      ok(!view.has('#issues img'), 'Тема второй заявки превратилась в элемент img. Выводите тему через textContent.');
      ok(rowOf(view, '2').textContent.includes(LONG), 'Угловые скобки темы должны быть видны как обычный текст.');
      same(rowOf(view, '1').querySelectorAll('button').length, 2, 'У открытой заявки две кнопки: «Закрепить» и «Закрыть».');
      same([...rowOf(view, '3').querySelectorAll('button')].map(button => button.textContent.trim()), ['Закрепить'], 'У закрытой заявки кнопки «Закрыть» нет.');
    },
    delegation: async page => {
      const listened = new Set();
      const { document, window, problems } = await page.open({ globals: { alert() {} } });
      same(problems.map(String), [], 'Скрипт страницы должен запускаться без ошибок.');
      const original = window.EventTarget.prototype.addEventListener;
      window.EventTarget.prototype.addEventListener = function (type, ...rest) { if (type === 'click') listened.add(this.tagName); return original.call(this, type, ...rest); };
      document.querySelector('#status').dispatchEvent(new window.Event('change', { bubbles: true }));
      const view = viewOf(document, problems);
      view.click(view.button('Закрыть', '#issues li[data-id="4"]'));
      ok(!rowOf(view, '4').textContent.includes('Закрыть'), 'После «Закрыть» заявка становится закрытой, и кнопка исчезает.');
      view.click(view.button('Закрыть', '#issues li[data-id="1"]'));
      ok(!rowOf(view, '1').textContent.includes('Закрыть'), 'Кнопки в перерисованном списке тоже работают.');
      same([...listened], [], 'При перерисовке не нужны новые обработчики click: достаточно одного на #issues.');
      view.click('#issues');
    },
    pinned: async page => {
      const view = await openPage(page);
      view.click(view.button('Закрепить', '#issues li[data-id="4"]'));
      view.click(view.button('Закрепить', '#issues li[data-id="3"]'));
      same(rowIds(view), ['3', '4', '1', '2'], 'Закреплённые стоят первыми, внутри обеих частей порядок исходный.');
      ok(rowOf(view, '4').classList.contains('pinned') && !rowOf(view, '1').classList.contains('pinned'), 'Класс pinned есть только у закреплённых строк.');
      view.click(view.button('Открепить', '#issues li[data-id="3"]'));
      same(rowIds(view), ['4', '1', '2', '3'], '«Открепить» возвращает строку на место.');
    },
    storage: async page => {
      const first = await openPage(page);
      first.click(first.button('Закрепить', '#issues li[data-id="4"]'));
      const saved = first.window.localStorage.getItem('pinned-issues');
      same(saved && JSON.parse(saved), ['4'], 'В localStorage по ключу pinned-issues лежит JSON-массив закреплённых id.');
      const reloaded = await openPage(page, { storage: { 'pinned-issues': saved } });
      same(rowIds(reloaded), ['4', '1', '2', '3'], 'После перезагрузки закрепление сохраняется.');
      for (const broken of ['{сломано', 'null', '{"id":4}']) {
        const view = await openPage(page, { storage: { 'pinned-issues': broken } });
        same(rowIds(view), ['1', '2', '3', '4'], `Запись ${broken} не должна ломать страницу.`);
      }
    },
    address: async page => {
      const view = await openPage(page);
      view.choose('#status', 'DONE');
      same([rowIds(view), view.window.location.search], [['3'], '?status=DONE'], 'Выбор статуса фильтрует список и попадает в адрес.');
      view.choose('#status', 'ALL');
      same([rowIds(view).length, view.window.location.search], [4, ''], 'Для «Все» параметра в адресе нет.');
      const shared = await openPage(page, { query: '?status=DONE' });
      same([rowIds(shared), shared.find('#status').value], [['3'], 'DONE'], 'По ссылке открывается тот же вид, и поле показывает тот же статус.');
      const unknown = await openPage(page, { query: '?status=HACK' });
      same([rowIds(unknown).length, unknown.find('#status').value], [4, 'ALL'], 'Неизвестный статус в адресе означает «Все».');
    },
    back: async page => {
      const view = await openPage(page);
      view.choose('#status', 'DONE'); view.choose('#status', 'OPEN');
      const back = async () => { const moved = new Promise(done => view.window.addEventListener('popstate', done, { once: true })); view.window.history.back(); await Promise.race([moved, tick(500)]); await tick(); view.settle(); };
      await back();
      same([rowIds(view), view.find('#status').value], [['3'], 'DONE'], '«Назад» возвращает прошлый статус в список и в поле: pushState при выборе и обработчик popstate.');
      await back();
      same([rowIds(view).length, view.find('#status').value], [4, 'ALL'], 'Второе «Назад» возвращает исходный вид.');
    },
    empty: async page => {
      const view = await openPage(page, { query: '?status=OPEN' });
      same([rowIds(view), view.find('#empty').hidden], [['1', '2', '4'], true], 'Пока заявки есть, сообщение скрыто.');
      for (const id of ['1', '2', '4']) view.click(view.button('Закрыть', `#issues li[data-id="${id}"]`));
      same([rowIds(view), view.find('#empty').hidden], [[], false], 'Когда закрыта последняя открытая заявка, фильтр «Открытые» показывает #empty.');
    },
  }, { file: 'main.js', kind: 'page' }),

  'w3-04-ex1': target({
    imports: async project => {
      const { stdout, stderr } = await runFile(project, 'main.mjs');
      const reason = stderr.split('\n').find(line => /^\w*Error/.test(line));
      if (reason) throw new Error(`main.mjs остановился: ${reason.replaceAll(project.directory, '.')}`);
      sameText(stdout.trimEnd(), '1. Не приходит \n2. Письмо уходи', 'Программа запускается, но печатает другое. Проверьте makeFilter и createCounter.');
    },
    filter: async project => {
      const solution = await loadFile(project, 'filters.mjs');
      need(solution, 'makeFilter');
      const issues = [{ id: '1', title: 'Не приходит Письмо', status: 'OPEN' }, { id: '2', title: 'Кнопка', status: 'DONE' }, { id: '3', title: 'Письмо дважды', status: 'DONE' }];
      const ids = filter => issues.filter(filter).map(issue => issue.id);
      same(ids(solution.makeFilter()), ['1', '2', '3'], 'Без настроек условие пропускает всё.');
      same(ids(solution.makeFilter({ status: 'DONE' })), ['2', '3'], 'Настройка status оставляет только этот статус.');
      same(ids(solution.makeFilter({ query: '  письмо ' })), ['1', '3'], 'Поиск не зависит от регистра и крайних пробелов.');
      same(ids(solution.makeFilter({ status: 'DONE', query: 'письмо' })), ['3'], 'Оба условия действуют вместе.');
    },
    counter: async project => {
      const solution = await loadFile(project, 'tools.mjs');
      need(solution, 'createCounter');
      const first = solution.createCounter(), second = solution.createCounter(10);
      same([first(), first(), second(), first(), second()], [1, 2, 10, 3, 11], 'Каждый счётчик помнит своё число: переменная объявлена внутри createCounter.');
    },
    memoize: async project => {
      const solution = await loadFile(project, 'tools.mjs');
      need(solution, 'memoize');
      const calls = [], length = solution.memoize(text => { calls.push(text); return text === '' ? undefined : text.length; });
      same([length('ёлка'), length('дом'), length('ёлка'), length(''), length('')], [4, 3, 4, undefined, undefined], 'Функция с памятью возвращает тот же ответ, что и compute.');
      same(calls, ['ёлка', 'дом', ''], 'compute вызывается один раз для каждого аргумента. Ответ undefined тоже запоминают: проверяйте has, а не значение.');
      const other = solution.memoize(text => text.toUpperCase());
      same(other('дом'), 'ДОМ', 'У каждой функции своя память.');
    },
    debounce: async project => {
      const solution = await loadFile(project, 'tools.mjs');
      need(solution, 'debounce');
      mock.timers.enable({ apis: ['setTimeout'] });
      try {
        const calls = [], search = solution.debounce((...args) => calls.push(args), 300);
        search('п', 1); mock.timers.tick(200); search('пи', 2); mock.timers.tick(200); search('пис', 3);
        same(calls, [], 'Пока вызовы продолжаются, action ждёт: каждый новый вызов отменяет прошлый таймер.');
        mock.timers.tick(299); same(calls, [], 'Пауза отсчитывается от последнего вызова.');
        mock.timers.tick(1); same(calls, [['пис', 3]], 'После паузы action выполняется один раз с аргументами последнего вызова.');
        search('письмо', 4); mock.timers.tick(300);
        same(calls.length, 2, 'После паузы функция снова готова к работе.');
      } finally { mock.timers.reset(); }
    },
  }, { file: 'main.mjs', kind: 'project', editablePaths: ['main.mjs', 'filters.mjs', 'tools.mjs'] }),

  'w3-05-ex1': target({
    'private-data': solution => {
      need(solution, 'IssueStore');
      const source = [{ id: '1', title: 'Письмо', status: 'OPEN' }], store = new solution.IssueStore(source);
      source.push({ id: '2', title: 'Чужая', status: 'OPEN' });
      same(store.issues.length, 1, 'Хранилище копирует массив: чужое изменение исходного списка его не касается.');
      store.issues.push({ id: '3', title: 'Чужая', status: 'OPEN' });
      same(store.issues.length, 1, 'store.issues возвращает копию: добавить заявку в обход add нельзя.');
      const open = Object.entries(store).filter(([, value]) => Array.isArray(value) || value instanceof Set || value instanceof Map).map(([name]) => name);
      same(open, [], 'Внутренние списки видны снаружи. Имя приватного поля начинается с #.');
      same(new solution.IssueStore().issues, [], 'Без аргумента список пуст.');
    },
    add: solution => {
      const store = new solution.IssueStore(two()), issue = store.add('  Новая тема ');
      ok(issue && typeof issue === 'object', 'add возвращает созданную заявку.');
      same([issue.title, issue.status], ['Новая тема', 'OPEN'], 'Крайние пробелы убраны, статус — OPEN.');
      same(store.issues.map(item => item.id).slice(0, 2), ['1', '2'], 'Новая заявка добавляется в конец.');
      const ids = [store.add('А').id, store.add('Б').id, issue.id, '1', '2'];
      same(new Set(ids).size, 5, 'Каждая заявка получает собственный id.');
      const error = thrown(() => store.add('   '), 'Пустая тема — ошибка: throw new Error(…).');
      ok(error.message.length > 5, 'Сообщение ошибки должно объяснять причину.');
      same(store.issues.length, 5, 'После ошибки список не меняется.');
    },
    complete: solution => {
      const store = new solution.IssueStore(two()), before = store.issues, first = before[0];
      store.complete('1');
      same(statuses(store), ['DONE', 'OPEN'], 'Закрывается только заявка с этим id.');
      same([before.length, first.status], [2, 'OPEN'], 'Полученные раньше список и объект остаются прежними: замените объект копией через map.');
      thrown(() => store.complete('9'), 'Неизвестный id — ошибка, а не тишина.');
    },
    subscribe: solution => {
      const store = new solution.IssueStore(two()), seen = [];
      const stopFirst = store.subscribe(issues => { seen.push(['первый', issues.length]); stopFirst(); });
      ok(typeof stopFirst === 'function', 'subscribe возвращает функцию отписки.');
      const stopSecond = store.subscribe(issues => seen.push(['второй', issues.length]));
      store.add('Тема');
      same(seen, [['первый', 3], ['второй', 3]], 'Оба подписчика получают новый список, даже если первый отписался во время уведомления.');
      store.add('Ещё');
      same(seen.length, 3, 'После отписки первый подписчик молчит.');
      stopSecond(); store.complete('1');
      same(seen.length, 3, 'После отписки второй подписчик молчит.');
      const other = new solution.IssueStore(two()); let calls = 0;
      other.subscribe(() => { calls += 1; });
      other.complete('1'); other.complete('1');
      same(calls, 1, 'Повторное закрытие ничего не меняет, поэтому и не уведомляет.');
    },
    undo: solution => {
      const store = new solution.IssueStore(two()), seen = [];
      const { undo } = store;
      store.subscribe(issues => seen.push(issues.length));
      store.add('Тема'); store.complete('1');
      try { undo(); } catch (error) { throw new Error(`Метод undo, отделённый от объекта, потерял this: ${error.message}. Объявите его стрелочной функцией-полем.`); }
      same([store.issues.length, statuses(store)[0]], [3, 'OPEN'], 'Первая отмена возвращает статус.');
      undo();
      same(store.issues.map(issue => issue.id), ['1', '2'], 'Вторая отмена убирает добавленную заявку.');
      same(seen, [3, 3, 3, 2], 'Каждая отмена уведомляет подписчиков.');
      undo();
      same([store.issues.length, seen.length], [2, 4], 'Когда отменять нечего, ничего не происходит.');
    },
    inheritance: solution => {
      need(solution, 'LoggedStore');
      const store = new solution.LoggedStore(two());
      ok(store instanceof solution.IssueStore, 'LoggedStore наследует IssueStore.');
      store.complete('2');
      same([statuses(store), store.log], [['OPEN', 'DONE'], ['2']], 'complete наследника вызывает super.complete(id) и записывает id в log.');
      thrown(() => store.complete('9'), 'Ошибка родителя не должна теряться.');
      same(store.log, ['2'], 'Неудачное закрытие в журнал не попадает: сначала super.complete, потом запись.');
      same(new solution.LoggedStore(two()).log, [], 'У каждого объекта свой журнал.');
    },
  }),

  'w3-workshop-ex1': target({
    list: async page => {
      const view = await openPage(page);
      same(titlesOf(view), ['Не приходит письмо', 'Письмо уходит дважды', 'Долгий вход по утрам', 'Сменить логотип'], 'Порядок: срочность HIGH, MEDIUM, LOW, внутри — по времени добавления.');
      for (const [id, words] of [['1', ['Открыта', 'высокая']], ['2', ['Закрыта', 'низкая']], ['3', ['В работе', 'средняя']]]) {
        const text = rowOf(view, id).textContent;
        for (const word of words) ok(text.toLowerCase().includes(word.toLowerCase()), `В строке заявки ${id} нет слова «${word}». Сейчас там: «${text.replace(/\s+/g, ' ').trim()}».`);
      }
    },
    status: async page => {
      const view = await openPage(page);
      const press = label => { const button = view.button(label, '#issues li[data-id="4"]'); button.focus(); view.click(button); };
      press('Взять в работу'); press('Закрыть');
      ok(rowOf(view, '4').textContent.includes('Закрыта'), 'После двух нажатий заявка закрыта.');
      ok(view.document.activeElement === view.button('Открыть снова', '#issues li[data-id="4"]'), 'Фокус потерян: после перерисовки верните его кнопке той же заявки (element.focus()).');
      press('Открыть снова');
      ok(rowOf(view, '4').textContent.includes('Открыта'), 'Закрытую заявку можно открыть снова.');
    },
    filter: async page => {
      const view = await openPage(page);
      same(view.text('#summary'), 'Показано 4 из 4', 'Итог виден сразу.');
      view.choose(field('filters', 'status'), 'OPEN');
      same([titlesOf(view), view.text('#summary')], [['Не приходит письмо', 'Долгий вход по утрам'], 'Показано 2 из 4'], 'Список меняется сразу после выбора статуса.');
      view.type(field('filters', 'q'), ' ВХОД ');
      same(titlesOf(view), ['Долгий вход по утрам'], 'Поиск действует вместе со статусом, без учёта регистра и крайних пробелов.');
      view.click(view.button('Взять в работу', '#issues li[data-id="4"]'));
      same([titlesOf(view), view.find('#empty').hidden, view.text('#summary')], [[], false, 'Показано 0 из 4'], 'Заявка сменила статус и ушла из фильтра: виден #empty.');
      view.choose(field('filters', 'status'), 'ALL'); view.type(field('filters', 'q'), '');
      same([titlesOf(view).length, view.find('#empty').hidden], [4, true], 'Без ограничений снова видны все заявки, #empty скрыт.');
    },
    create: async page => {
      const view = await openPage(page), title = 'Тема с <b>тегом</b>';
      view.type(field('new-issue', 'title'), `  ${title} `); view.choose(field('new-issue', 'priority'), 'HIGH'); view.submit('#new-issue');
      same(titlesOf(view).length, 5, 'После отправки формы заявка появляется в списке.');
      const row = view.all('#issues li')[1];
      ok(row.textContent.includes(title) && !row.querySelector('b'), 'Новая срочная заявка стоит после прежней срочной, а теги в теме видны как текст.');
      ok(row.textContent.includes('Открыта'), 'Новая заявка открыта.');
      ok(row.dataset.id && new Set(rowIds(view)).size === 5, 'У новой заявки собственный data-id.');
      same([view.find(field('new-issue', 'title')).value, view.document.activeElement === view.find(field('new-issue', 'title'))], ['', true], 'После добавления поле пустое, и фокус стоит в нём.');
    },
    'input-errors': async page => {
      const view = await openPage(page), title = field('new-issue', 'title');
      const refuse = (value, reason) => {
        view.type(title, value); view.submit('#new-issue');
        same(titlesOf(view).length, 4, `${reason}: заявка не добавляется.`);
        ok(view.text('#error').length > 3, `${reason}: в #error нужно объяснение. Если форму останавливает сам браузер (required, maxlength), добавьте форме novalidate.`);
        same(view.find(title).value, value, `${reason}: набранный текст остаётся в поле.`);
      };
      refuse('   ', 'Пустая тема'); refuse('а'.repeat(81), 'Тема из 81 символа');
      view.type(title, 'а'.repeat(80)); view.submit('#new-issue');
      same([titlesOf(view).length, view.text('#error')], [5, ''], 'Тема из 80 символов допустима, и после удачи сообщение исчезает.');
    },
    storage: async page => {
      const first = await openPage(page);
      first.type(field('new-issue', 'title'), 'Новая'); first.submit('#new-issue'); first.click(first.button('Взять в работу', '#issues li[data-id="1"]'));
      const saved = first.window.localStorage.getItem('w3-issues');
      ok(saved, 'В localStorage нет записи w3-issues.');
      const second = await openPage(page, { storage: { 'w3-issues': saved } });
      ok(titlesOf(second).length === 5 && rowOf(second, '1').textContent.includes('В работе'), 'После перезагрузки остаются и новая заявка, и новый статус.');
      second.type(field('new-issue', 'title'), 'Ещё одна'); second.submit('#new-issue');
      same(new Set(rowIds(second)).size, 6, 'После перезагрузки новые id не повторяют старые.');
      const broken = await openPage(page, { storage: { 'w3-issues': '{сломано' } });
      same(titlesOf(broken).length, 4, 'Повреждённая запись заменяется начальными данными.');
    },
    address: async page => {
      const view = await openPage(page);
      view.choose(field('filters', 'status'), 'OPEN'); view.type(field('filters', 'q'), 'письмо');
      const params = new URLSearchParams(view.window.location.search);
      same(Object.fromEntries(params), { status: 'OPEN', q: 'письмо' }, 'Фильтр записан в адрес.');
      view.choose(field('filters', 'status'), 'ALL'); view.type(field('filters', 'q'), '');
      same(view.window.location.search, '', 'Значения по умолчанию в адрес не пишутся.');
      const shared = await openPage(page, { query: `?${params}` });
      same([titlesOf(shared), shared.find(field('filters', 'q')).value], [['Не приходит письмо'], 'письмо'], 'По ссылке открывается тот же список, поля заполнены.');
    },
  }, { file: 'main.js', kind: 'page', editablePaths: ['index.html', 'styles.css', 'main.js', 'store.js', 'view.js'] }),
};
