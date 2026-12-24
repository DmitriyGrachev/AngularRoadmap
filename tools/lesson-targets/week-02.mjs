import { need, ok, same, sameText, target, thrown, unchanged } from './define.mjs';

const queue = () => [
  { id: 'ISS-1', title: 'Ёлка в отчёте', status: 'OPEN', priority: 'LOW', assignee: 'Мария' },
  { id: 'ISS-2', title: 'Письмо', status: 'DONE', priority: 'HIGH', assignee: 'Анна' },
  { id: 'ISS-3', title: 'Жалоба', status: 'IN_PROGRESS', priority: 'LOW', assignee: 'Анна' },
  { id: 'ISS-4', title: 'Доступ', status: 'OPEN', priority: 'MEDIUM', assignee: null },
  { id: 'ISS-5', title: 'Вход', status: 'OPEN', priority: 'HIGH' },
  { id: 'ISS-6', title: 'Яндекс-карта', status: 'OPEN', priority: 'LOW', assignee: 'Илья' },
  { id: 'ISS-7', title: 'Поиск', status: 'OPEN', priority: 'MEDIUM', assignee: 'Мария' },
];
const ids = list => list.map(item => item.id);

const row = (id, extra = {}) => ({ id, priority: 'LOW', status: 'OPEN', title: `Тема ${id}`, assignee: null, due: null, ...extra });

export const week02 = {
  'w2-01-ex1': target({
    describe: solution => {
      need(solution, 'describe');
      same(solution.describe(null), 'null', 'typeof null даёт object, поэтому null проверяют отдельно.');
      same(solution.describe(NaN), 'NaN', 'NaN — это число, которое не равно даже себе. Поможет Number.isNaN.');
      same(solution.describe([1, 2]), 'array', 'Для массива typeof даёт object. Поможет Array.isArray.');
      same(['a', 0, false, undefined, {}, () => 1].map(value => solution.describe(value)), ['string', 'number', 'boolean', 'undefined', 'object', 'function'], 'Для остальных значений верните результат typeof.');
    },
    'zero-is-a-value': solution => {
      need(solution, 'pageLabel');
      same(solution.pageLabel(0, 4), 'Страница 1 из 4', 'Первая страница имеет номер 0: это значение, а не отсутствие номера.');
      same(solution.pageLabel(3, 4), 'Страница 4 из 4', 'Номер для человека на единицу больше номера из API.');
      same(solution.pageLabel(1), 'Страница 2', 'Если общее число неизвестно, часть «из …» не нужна.');
      same(solution.pageLabel(1, null), 'Страница 2', 'null тоже означает, что общее число неизвестно.');
      same(solution.pageLabel(0, 0), 'Нет страниц', 'Ноль страниц и неизвестное число — разные случаи.');
    },
    'text-to-number': solution => {
      need(solution, 'toCount');
      for (const [text, expected] of [['12', 12], [' 7 ', 7], ['0', 0], ['', null], ['   ', null], ['12a', null], ['abc', null], ['-1', null], ['1.5', null]])
        same(solution.toCount(text), expected, `Для текста ${JSON.stringify(text)} нужен другой результат.`);
    },
    defaults: solution => {
      need(solution, 'pageSize');
      same(solution.pageSize({ pageSize: 50 }), 50, 'Заданный размер используется как есть.');
      same(solution.pageSize({ pageSize: 0 }), 0, 'Ноль задан явно. Оператор || заменит его, а ?? — нет.');
      for (const settings of [{}, { pageSize: null }, null, undefined]) same(solution.pageSize(settings), 20, 'Без настроек или без поля размер равен 20. Поможет ?. перед чтением поля.');
    },
    'same-issue': solution => {
      need(solution, 'isSameIssue');
      same(solution.isSameIssue({ id: 12 }, { id: '12' }), true, 'Число из API и строка из адреса обозначают одну заявку.');
      same(solution.isSameIssue({ id: '12' }, { id: '012' }), false, 'Строки «12» и «012» — разные id. Оператор == и преобразование в число их путают.');
      same(solution.isSameIssue({ id: 0 }, { id: '' }), false, 'Пустая строка не равна нулю: сравнивайте строковый вид.');
      same(solution.isSameIssue(null, { id: 1 }), false, 'Отсутствующая заявка ни с чем не совпадает.');
      same(solution.isSameIssue({}, {}), false, 'Две заявки без id нельзя считать одинаковыми.');
    },
  }),

  'w2-02-ex1': target({
    'due-status': solution => {
      need(solution, 'dueStatus');
      for (const [days, expected] of [[-1, 'просрочена'], [0, 'сегодня'], [1, 'скоро'], [3, 'скоро'], [4, 'есть время'], [30, 'есть время']])
        same(solution.dueStatus(days), expected, `Для ${days} дн. нужен другой ответ. Если получено undefined, в этой ветке нет return.`);
    },
    'count-where': solution => {
      need(solution, 'countWhere');
      const issues = [{ id: 1, status: 'OPEN' }, { id: 2, status: 'DONE' }, { id: 3, status: 'OPEN' }], seen = [];
      const count = unchanged(data => solution.countWhere(data, issue => { seen.push(issue?.id); return issue.status === 'OPEN'; }), issues, 'Функция только считает: список менять нельзя.');
      same(count, 2, 'Верните число заявок, для которых test ответила true.');
      same(seen, [1, 2, 3], 'test вызывается один раз для каждой заявки по порядку и получает саму заявку.');
      same(solution.countWhere(issues, issue => issue.id > 2), 1, 'Условие задаёт тот, кто вызывает функцию: не проверяйте статус внутри.');
      same(solution.countWhere([], () => true), 0, 'В пустом списке считать нечего.');
    },
    pages: solution => {
      need(solution, 'pageNumbers');
      same(solution.pageNumbers(25, 10), [0, 1, 2], '25 заявок по 10 — три страницы, последняя неполная.');
      same(solution.pageNumbers(20, 10), [0, 1], 'Ровно 20 заявок помещаются на две страницы: лишней быть не должно.');
      same(solution.pageNumbers(11), [0, 1], 'Без второго аргумента размер страницы — 10.');
      same(solution.pageNumbers(0), [], 'Для нуля заявок страниц нет.');
    },
    'join-titles': solution => {
      need(solution, 'joinTitles');
      same(solution.joinTitles(', ', 'Почта', '', 'Отчёт'), 'Почта, Отчёт', 'Пустая тема пропускается вместе со своим разделителем.');
      same(solution.joinTitles(' / ', '', 'Поиск'), 'Поиск', 'Разделитель ставится только между темами.');
      same(solution.joinTitles(' / ', 'А', 'Б', 'В', 'Г'), 'А / Б / В / Г', 'Число тем не ограничено: нужен параметр ...titles.');
      same(solution.joinTitles(', '), '', 'Без тем результат — пустая строка.');
    },
    'first-free': solution => {
      need(solution, 'firstFree');
      for (const [used, expected] of [[[1, 2, 4], 3], [[], 1], [[2, 3], 1], [[3, 1, 2], 4]]) same(solution.firstFree(used), expected, `Для занятых номеров [${used}] нужен другой ответ.`);
      ok(solution.firstFree([1, 2, 3, 5]) === 4, 'Массив может быть длиннее ответа: ищите первый пропуск.');
    },
  }),

  'w2-04-ex1': target({
    sort: solution => {
      need(solution, 'sortByPriority');
      const result = unchanged(data => solution.sortByPriority(data), queue(), 'sort меняет массив, на котором вызван. Сначала сделайте копию: [...issues].');
      same(ids(result), ['ISS-5', 'ISS-2', 'ISS-4', 'ISS-7', 'ISS-1', 'ISS-3', 'ISS-6'], 'Порядок: HIGH, MEDIUM, LOW, внутри — по теме. Буква «Ё» должна стоять рядом с «Е»: поможет localeCompare(…, \'ru\').');
    },
    group: solution => {
      need(solution, 'groupByStatus');
      const groups = unchanged(data => solution.groupByStatus(data), queue(), 'Группировка не меняет исходный список.');
      same(Object.keys(groups).sort(), ['DONE', 'IN_PROGRESS', 'OPEN'], 'В результате всегда три ключа.');
      same(ids(groups.OPEN), ['ISS-1', 'ISS-4', 'ISS-5', 'ISS-6', 'ISS-7'], 'Внутри группы сохраняется исходный порядок.');
      same(solution.groupByStatus([]), { OPEN: [], IN_PROGRESS: [], DONE: [] }, 'Для пустого списка — три пустые группы: экран покажет три столбца.');
    },
    index: solution => {
      need(solution, 'indexById');
      const issues = queue(), index = solution.indexById(issues);
      ok(index instanceof Map, 'Верните Map, а не обычный объект.');
      same(index.size, 7, 'В индексе столько записей, сколько заявок.');
      ok(index.get('ISS-3') === issues[2], 'Значение — та же самая заявка, а не копия и не номер.');
      ok(index.get('ISS-99') === undefined, 'Для неизвестного id Map сам вернёт undefined.');
    },
    unique: solution => {
      need(solution, 'assignees');
      same(unchanged(data => solution.assignees(data), queue(), 'Список исполнителей не меняет заявки.'), ['Анна', 'Илья', 'Мария'], 'Каждое имя один раз, по алфавиту, без null и undefined.');
      same(solution.assignees([]), [], 'Нет заявок — нет исполнителей.');
    },
    workload: solution => {
      need(solution, 'workload');
      same(unchanged(data => solution.workload(data), queue(), 'Подсчёт не меняет заявки.'), [{ name: 'Мария', open: 2 }, { name: 'Анна', open: 1 }, { name: 'Илья', open: 1 }], 'Считайте только незакрытые заявки. Сначала больше, при равенстве — по имени.');
      same(solution.workload([{ id: '1', title: 'А', status: 'DONE', priority: 'LOW', assignee: 'Анна' }]), [], 'Если у исполнителя всё закрыто, строки в отчёте нет.');
    },
    'card-line': solution => {
      need(solution, 'cardLine');
      same(solution.cardLine({ id: 'ISS-1', title: 'Письмо', assignee: 'Анна' }), 'ISS-1 · Письмо · Анна', 'Три части через « · ».');
      same(solution.cardLine({ id: 'ISS-2', title: 'Вход' }), 'ISS-2 · Вход · без исполнителя', 'Поля assignee может не быть.');
      same(solution.cardLine({ id: 'ISS-3', title: 'Доступ', assignee: null }), 'ISS-3 · Доступ · без исполнителя', 'Значение по умолчанию в параметре не заменяет null: для него нужен ??.');
    },
  }),

  'w2-05-ex1': target({
    'parse-line': solution => {
      need(solution, 'parseLine');
      same(solution.parseLine('ISS-12 | high | Исправить поиск | 2026-10-20', 1), { id: 'ISS-12', priority: 'HIGH', title: 'Исправить поиск', due: '2026-10-20' }, 'Части разделяет «|», пробелы по краям убираются, срочность — в верхнем регистре.');
      same(solution.parseLine('  ISS-7|Low|Отчёт|2028-02-29  ', 2), { id: 'ISS-7', priority: 'LOW', title: 'Отчёт', due: '2028-02-29' }, 'Пробелов вокруг разделителя может не быть, 29 февраля 2028 года существует.');
    },
    'parse-errors': solution => {
      need(solution, 'parseLine', 'ParseError');
      for (const [text, reason] of [
        ['ISS-1 | LOW | Тема', 'не хватает части'], ['ISS-1 | LOW | Тема | 2026-10-20 | лишнее', 'частей больше четырёх'],
        ['12 | LOW | Тема | 2026-10-20', 'номер без ISS-'], ['ISS-1a | LOW | Тема | 2026-10-20', 'номер с лишней буквой'],
        ['ISS-1 | URGENT | Тема | 2026-10-20', 'неизвестная срочность'], ['ISS-1 | LOW |   | 2026-10-20', 'пустая тема'],
        ['ISS-1 | LOW | Тема | 20.10.2026', 'другая запись даты'], ['ISS-1 | LOW | Тема | 2026-02-30', '30 февраля не существует'], ['ISS-1 | LOW | Тема | 2026-13-01', 'тринадцатого месяца нет'],
      ]) {
        const error = thrown(() => solution.parseLine(text, 7), `Для строки «${text}» нужна ошибка: ${reason}.`);
        ok(error instanceof solution.ParseError, `Для «${text}» нужен throw new ParseError(line, причина), а получено: ${error}.`);
        same(error.line, 7, 'Передайте в ParseError номер строки: по нему ошибку найдут в файле.');
      }
    },
    'days-until': solution => {
      need(solution, 'daysUntil');
      for (const [due, today, expected] of [['2026-10-20', '2026-10-18', 2], ['2026-10-18', '2026-10-18', 0], ['2026-10-01', '2026-10-18', -17], ['2027-01-01', '2026-12-31', 1], ['2026-03-30', '2026-03-28', 2]])
        same(solution.daysUntil(due, today), expected, `От ${today} до ${due}.`);
    },
    'due-text': solution => {
      need(solution, 'dueText');
      for (const [days, expected] of [[0, 'сегодня'], [1, 'через 1 день'], [2, 'через 2 дня'], [5, 'через 5 дней'], [11, 'через 11 дней'], [21, 'через 21 день'], [-1, 'просрочена на 1 день'], [-3, 'просрочена на 3 дня'], [-12, 'просрочена на 12 дней']])
        same(solution.dueText(days), expected, `Для ${days} нужна другая надпись.`);
    },
    'format-date': solution => {
      need(solution, 'formatDate');
      same(solution.formatDate('2026-10-05'), '05.10.2026', 'День и месяц — две цифры.');
      same(solution.formatDate('2026-01-31'), '31.01.2026', 'Порядок: день, месяц, год.');
    },
    settings: solution => {
      need(solution, 'readSettings');
      same(solution.readSettings('{"theme":"dark"}'), { pageSize: 20, theme: 'dark' }, 'Недостающие поля берутся из значений по умолчанию.');
      same(solution.readSettings('{"pageSize":50,"theme":"dark"}'), { pageSize: 50, theme: 'dark' }, 'Сохранённые значения важнее значений по умолчанию.');
      for (const text of ['{сломано', '', null, 'null', '12', '[1,2]']) same(solution.readSettings(text), { pageSize: 20, theme: 'light' }, `Вход ${JSON.stringify(text)} не должен ломать страницу.`);
    },
  }),

  'w2-workshop-ex1': target({
    'parse-rows': solution => {
      need(solution, 'parseIssues');
      const { issues, errors } = solution.parseIssues('# заголовок\r\n\r\nISS-1 | high | OPEN | Письмо | Анна | 2026-10-20\r\n ISS-2|LOW|DONE|Поиск|-|- \r\n');
      same(issues, [
        { id: 'ISS-1', priority: 'HIGH', status: 'OPEN', title: 'Письмо', assignee: 'Анна', due: '2026-10-20' },
        { id: 'ISS-2', priority: 'LOW', status: 'DONE', title: 'Поиск', assignee: null, due: null },
      ], 'Пустые строки и строки с # пропускаются, прочерк становится null. В Windows строка заканчивается на \\r\\n: лишний \\r уберёт trim.');
      same(errors, [], 'Комментарий и пустая строка — не ошибки.');
      same(solution.parseIssues(''), { issues: [], errors: [] }, 'Пустой файл — не ошибка.');
    },
    'parse-errors': solution => {
      need(solution, 'parseIssues');
      const text = ['# выгрузка', 'ISS-1 | URGENT | OPEN | А | - | -', 'ISS-2 | LOW | OPEN | Б | - | -', '', 'ISS-3 | LOW | CLOSED | В | - | -', '4 | LOW | OPEN | Г | - | -', 'ISS-5 | LOW | OPEN |  | - | -', 'ISS-6 | LOW | OPEN | Е | - | 2026-02-30', 'ISS-7 | LOW | OPEN | Ё | -', 'ISS-8 | LOW | OPEN | Ж | - | -'].join('\n');
      const { issues, errors } = solution.parseIssues(text);
      same(issues.map(issue => issue.id), ['ISS-2', 'ISS-8'], 'Неверная строка не останавливает разбор: верные до и после неё сохраняются.');
      same(errors.map(error => error.line), [2, 5, 6, 7, 8, 9], 'Номер строки — как в редакторе: с единицы, комментарии и пустые строки тоже считаются.');
      for (const error of errors) ok(typeof error.reason === 'string' && error.reason.trim() !== '', `У ошибки в строке ${error.line} нет причины: заполните reason.`);
      ok(errors[0].reason.includes('URGENT'), `Причина должна называть неверное значение, а получено: «${errors[0].reason}».`);
    },
    'parse-duplicates': solution => {
      need(solution, 'parseIssues');
      const { issues, errors } = solution.parseIssues('ISS-1 | LOW | OPEN | Первая | - | -\nISS-1 | HIGH | DONE | Вторая | - | -\nISS-2 | LOW | OPEN | Третья | - | -');
      same(issues.map(issue => issue.title), ['Первая', 'Третья'], 'При повторе номера остаётся первая запись.');
      same(errors.map(error => error.line), [2], 'Повтор — ошибка данных: сообщите о строке с повтором.');
      ok(errors[0].reason.includes('ISS-1'), 'В причине назовите повторённый номер.');
    },
    counts: solution => {
      need(solution, 'buildReport');
      const report = unchanged(data => solution.buildReport(data, '2026-10-18'), [row('ISS-1'), row('ISS-2', { status: 'DONE' }), row('ISS-3')], 'Расчёт не меняет заявки.');
      same([report.today, report.total], ['2026-10-18', 3], 'Сводка хранит дату расчёта и общее число заявок.');
      same(report.byStatus, { OPEN: 2, IN_PROGRESS: 0, DONE: 1 }, 'Все три статуса есть всегда, даже с нулём.');
    },
    overdue: solution => {
      need(solution, 'buildReport');
      const report = unchanged(data => solution.buildReport(data, '2026-10-18'), [
        row('ISS-10', { due: '2026-10-17' }), row('ISS-9', { due: '2026-10-17' }), row('ISS-3', { due: '2026-09-30', status: 'IN_PROGRESS' }),
        row('ISS-4', { due: '2026-10-01', status: 'DONE' }), row('ISS-5', { due: '2026-10-18' }), row('ISS-6'), row('ISS-7', { due: '2026-11-01' }),
      ], 'Сортировка просроченных не должна менять исходный список.');
      same(report.overdue, [{ id: 'ISS-3', title: 'Тема ISS-3', days: 18 }, { id: 'ISS-9', title: 'Тема ISS-9', days: 1 }, { id: 'ISS-10', title: 'Тема ISS-10', days: 1 }],
        'Просрочены незакрытые заявки со сроком раньше today; срок «сегодня» ещё не прошёл. Сначала самые давние, при равенстве ISS-9 идёт раньше ISS-10.');
    },
    workload: solution => {
      need(solution, 'buildReport');
      const report = unchanged(data => solution.buildReport(data, '2026-10-18'), [
        row('ISS-1'), row('ISS-2'), row('ISS-3'), row('ISS-4', { assignee: 'Мария' }), row('ISS-5', { assignee: 'Анна' }),
        row('ISS-6', { assignee: 'Илья', status: 'IN_PROGRESS' }), row('ISS-7', { assignee: 'Илья' }), row('ISS-8', { assignee: 'Олег', status: 'DONE' }),
      ], 'Подсчёт загрузки не меняет заявки.');
      same(report.workload, [{ name: 'Илья', open: 2 }, { name: 'Анна', open: 1 }, { name: 'Мария', open: 1 }, { name: 'без исполнителя', open: 3 }],
        'Закрытые не считаются. Сначала больше, при равенстве по имени; «без исполнителя» всегда последняя.');
    },
    'format-full': solution => {
      need(solution, 'formatReport');
      const text = solution.formatReport({
        today: '2026-11-05', total: 1024, byStatus: { OPEN: 3, IN_PROGRESS: 1, DONE: 1020 },
        overdue: [{ id: 'ISS-3', title: 'Отчёт', days: 22 }, { id: 'ISS-100', title: 'Вход', days: 1 }, { id: 'ISS-7', title: 'Поиск', days: 11 }],
        workload: [{ name: 'Анна', open: 3 }, { name: 'Константин', open: 1 }],
      }, [{ line: 6, reason: 'неверный номер «5»' }]);
      sameText(text, `Отчёт на 05.11.2026
Всего заявок: 1024
Открыто 3 · В работе 1 · Закрыто 1020

Просрочено:
  ISS-3    Отчёт — на 22 дня
  ISS-100  Вход — на 1 день
  ISS-7    Поиск — на 11 дней

Загрузка:
  Анна        ███ 3
  Константин  █ 1

Ошибки в данных:
  Строка 6: неверный номер «5»`, 'Сравните отчёт с образцом в README. Столбцы выравнивает padEnd по самому длинному значению, между столбцами два пробела.');
    },
    'format-empty': solution => {
      need(solution, 'formatReport');
      sameText(solution.formatReport({ today: '2026-10-18', total: 0, byStatus: { OPEN: 0, IN_PROGRESS: 0, DONE: 0 }, overdue: [], workload: [] }), `Отчёт на 18.10.2026
Всего заявок: 0
Открыто 0 · В работе 0 · Закрыто 0`, 'Раздел без строк не печатается вместе с заголовком и пустой строкой перед ним. Второй аргумент можно не передавать.');
    },
  }, { editablePaths: ['parse.mjs', 'report.mjs', 'format.mjs'] }),
};
