import { assertHonestTypes, assertUiTypes } from '../type-check.mjs';
import { deferred, frozen, need, ok, rejected, same, tick, unchanged } from './define.mjs';
import { component, service } from './render.mjs';
import { outcome, play } from './rx.mjs';
import { server, startingIssues } from './server.mjs';

/** Requests that the check answers one by one. `began` is the order of starts, `signals` are what the workers received. */
function lanes(count) {
  const gates = Array.from({ length: count }, deferred), began = [], signals = [];
  return { gates, began, signals, worker: (item, index, signal) => { began.push(item); signals[index] = signal; return gates[index].promise; } };
}

/** «Has exactly this type»: for the compiler, not for people. */
const SAME = 'type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;';
const problems = result => (result.ok ? 'подошло' : result.problems.map(({ path, expected, actual }) => `${path} | ${expected} | ${JSON.stringify(actual)}`));
const issue = changed => ({ ...startingIssues()[0], ...changed });
const without = (value, name) => Object.fromEntries(Object.entries(value).filter(([key]) => key !== name));

export const week14 = {
  'w14-01-ex1': component({
    limit: async solution => {
      need(solution, 'mapConcurrent', 'loadInOrder', 'loadEach');
      const { gates, began, worker } = lanes(6), result = solution.mapConcurrent(frozen(['а', 'б', 'в', 'г', 'д', 'е']), 2, worker);
      result.catch(() => {}); await tick();
      same(began, ['а', 'б'], 'Предел два: сразу начинаются только две работы, и обе — не одна.');
      gates[1].resolve('Б'); await tick();
      same(began, ['а', 'б', 'в'], '«б» закончилась, «а» ещё идёт. Свободное место занимает следующая работа, а не пачка из двух.');
      gates[2].resolve('В'); await tick(); gates[3].resolve('Г'); await tick();
      same(began, ['а', 'б', 'в', 'г', 'д'], 'Пока «а» идёт, остальные проходят по одной через второе место.');
      gates[0].resolve('А'); await tick(); gates[5].resolve('Е'); gates[4].resolve('Д');
      same(await result, ['А', 'Б', 'В', 'Г', 'Д', 'Е'], 'Закончились в порядке б, в, г, а, е, д. Результат стоит на местах исходного списка.');
      const seen = []; await solution.mapConcurrent(['x', 'y'], 1, async (item, index) => { seen.push([item, index]); });
      same(seen, [['x', 0], ['y', 1]], 'worker получает элемент и его номер.');
    },
    stop: async solution => {
      const { gates, began, signals, worker } = lanes(5), failure = new Error('нет связи'), result = solution.mapConcurrent(['а', 'б', 'в', 'г', 'д'], 2, worker);
      result.catch(() => {}); await tick();
      ok(signals[0] instanceof AbortSignal && !signals[0].aborted, 'Третий аргумент worker — AbortSignal. Пока отказов нет, он не прерван.');
      gates[0].reject(failure); gates[1].resolve('Б');
      same(await rejected(result, 'Первая работа отказала: результат тоже отказ.'), failure, 'Отказ доходит до вызывающего тем же объектом.');
      await tick();
      same(began, ['а', 'б'], 'После отказа новые работы не начинаются, хотя место освободилось.');
      ok(signals[1].aborted, 'Начатая работа узнаёт об отказе: её signal прерван.');
      const second = lanes(2), both = solution.mapConcurrent(['а', 'б'], 2, second.worker); both.catch(() => {}); await tick();
      second.gates[0].reject(failure); await rejected(both, 'Отказ первой — отказ всего.'); second.gates[1].reject(new Error('второй отказ')); await tick();
      same(await rejected(solution.mapConcurrent(['а'], 1, () => { throw failure; }), 'worker бросил ошибку, не вернув Promise. Это тоже отказ.'), failure, 'Ошибка из throw доходит тем же объектом.');
    },
    edges: async solution => {
      same(await solution.mapConcurrent([], 3, () => { throw new Error('работы нет'); }), [], 'Пустой список — пустой результат, worker не нужен.');
      same(await solution.mapConcurrent([2, 3], 9, async value => value * 2), [4, 6], 'Предел больше списка — обычный случай.');
      for (const limit of [0, -1, 1.5, NaN]) {
        const error = await rejected(Promise.race([solution.mapConcurrent([1], limit, async value => value), tick(200).then(() => 'молчание')]).then(value => { if (value !== 'молчание') return value; throw new Error('молчание'); }), `Предел ${limit} не имеет смысла: нужен RangeError.`);
        ok(error instanceof RangeError, `Предел ${limit} — это ошибка вызывающего: Promise отклоняется с RangeError. Сейчас: ${error.message}.`);
      }
    },
    stream: async solution => {
      const times = { а: 30, б: 10, в: 10, г: 10 }, names = frozen(Object.keys(times));
      const { requests, seen } = await play(({ request }) => solution.loadInOrder(names, 2, item => request(item, times[item], item.toUpperCase())));
      same(requests, ['→ а 0', '→ б 0', '← б 10', '→ в 10', '← в 20', '→ г 20', '← а 30', '← г 30'], 'loadInOrder: одновременно два запроса, свободное место занимается сразу.');
      same(seen, [[30, ['А', 'Б', 'В', 'Г']], [30, 'конец']], 'Один массив в порядке исходного списка, хотя «а» ответила позже «б» и «в».');
      same((await play(({ request }) => solution.loadInOrder([], 2, item => request(item, 1)))).values, [[], 'конец'], 'Пустой список — пустой массив, а не молчание.');
      const twice = await play(({ request, rx }) => { const answers$ = solution.loadInOrder(['а', 'б'], 1, item => request(item, 10, item)); return rx.concat(answers$, answers$); });
      same(twice.values, [['а', 'б'], ['а', 'б'], 'конец'], 'На один поток подписались дважды. Вторая подписка начинает заново и не видит следов первой.');
    },
    cancel: async solution => {
      const left = await play(({ request }) => solution.loadInOrder(['а', 'б', 'в'], 2, item => request(item, 50)), 20);
      same([left.requests.toSorted(), left.values], [['× а 20', '× б 20', '→ а 0', '→ б 0'].toSorted(), []], 'Подписчик ушёл через 20 мс: начатые запросы отменены, следующий не начался.');
      const failed = await play(({ request }) => solution.loadInOrder(['а', 'б', 'в'], 2, item => request(item, item === 'б' ? 10 : 50, item === 'б' ? new Error('503') : item)));
      same([failed.requests, failed.values], [['→ а 0', '→ б 0', '← б 10', '× а 10'], ['ошибка потока: 503']], 'Без одного из ответов массив не собрать: отказ отменяет остальных и становится ошибкой потока.');
    },
    each: async solution => {
      const broken = new Error('503'), times = { а: 30, б: 10, в: 10, г: 5 };
      const { requests, seen } = await play(({ request }) => solution.loadEach(frozen(Object.keys(times)), 2, item => request(item, times[item], item === 'б' ? broken : item.toUpperCase())));
      same(requests, ['→ а 0', '→ б 0', '← б 10', '→ в 10', '← в 20', '→ г 20', '← г 25', '← а 30'], 'loadEach: предел тот же, отказ «б» освобождает место для следующего.');
      same(seen, [[10, { item: 'б', ok: false, error: broken }], [20, { item: 'в', ok: true, value: 'В' }], [25, { item: 'г', ok: true, value: 'Г' }], [30, { item: 'а', ok: true, value: 'А' }], [30, 'конец']], 'Каждый итог приходит, как только известен, и говорит, чей он. Отказ — такой же итог.');
      const left = await play(({ request }) => solution.loadEach(['а', 'б', 'в'], 1, item => request(item, 10)), 15);
      same(left.requests, ['→ а 0', '← а 10', '→ б 10', '× б 15'], 'Подписчик ушёл: начатый запрос отменён, новых нет.');
    },
  }, 'pool.ts'),
  'w14-02-ex1': component({
    types: (solution, context) => assertUiTypes(context, `
      import { count, list, moment, nullable, oneOf, record, type Schema, text, type TypeOf } from './schema';
      import { type Issue, type IssuePage, issueSchema, pageOf } from './issue.schema';
      ${SAME}
      const schemaOfText: Same<TypeOf<typeof text>, string> = true;
      const schemaOfList: Same<TypeOf<Schema<number[]>>, number[]> = true;
      const person = record({ name: text, age: nullable(count), role: oneOf('ADMIN', 'USER'), marks: list(moment) });
      type Person = TypeOf<typeof person>;
      const olga: Person = { name: 'Ольга', age: null, role: 'ADMIN', marks: ['2026-10-01T09:00:00Z'] };
      // @ts-expect-error: Роли с таким именем в схеме нет.
      const ivan: Person = { name: 'Иван', age: 30, role: 'ГОСТЬ', marks: [] };
      // @ts-expect-error: Поле marks в схеме есть, значит, оно обязательно.
      const anna: Person = { name: 'Анна', age: 30, role: 'USER' };
      const modelOfIssue: Same<Issue, { id: string; title: string; description: string; status: 'OPEN' | 'IN_PROGRESS' | 'DONE'; priority: 'LOW' | 'MEDIUM' | 'HIGH'; createdAt: string }> = true;
      const page: IssuePage = { items: [], total: 0, page: 0, size: 10 };
      const first: Issue | undefined = page.items[0];
      const pageOfNames = pageOf(text);
      const names: TypeOf<typeof pageOfNames> = { items: ['Ольга'], total: 1, page: 0, size: 10 };
      const firstName: string = names.items[0];
      const result = issueSchema(null);
      if (result.ok) result.value.title.trim(); else result.problems[0].path.trim();
    `),
    source: async (solution, context) => {
      await assertUiTypes(context, `
        import type { Issue } from './issue.schema';
        // В схему добавлен статус BLOCKED.
        const blocked: Issue['status'] = 'BLOCKED';
      `, { file: 'issue.schema.ts', edit: text => { ok(/'DONE'/.test(text), "В issue.schema.ts нет статуса 'DONE': опишите заявку схемой record."); return text.replace(/'DONE'/, "'DONE', 'BLOCKED'"); } })
        .catch(error => { throw /BLOCKED/.test(error.message) ? new Error('В схему добавили статус, а тип Issue его не узнал. Источник должен быть один: type Issue = TypeOf<typeof issueSchema>.') : error; });
      await assertHonestTypes(context, ['issue.schema.ts', 'bad-response.ts', 'issue-api.ts']);
    },
    values: solution => {
      need(solution, 'text', 'count', 'moment', 'oneOf', 'nullable', 'list', 'record');
      const { count, moment, nullable, oneOf, text } = solution;
      same([count(0), count(12)], [{ ok: true, value: 0 }, { ok: true, value: 12 }], 'count принимает целые числа от нуля.');
      for (const value of [-1, 1.5, NaN, Infinity, '3', null]) ok(!count(value, 'total').ok, `count принял ${JSON.stringify(value) ?? value}: это не целое число от нуля.`);
      same(problems(count('3', 'total')), ['total | целое число от нуля | "3"'], 'Несовпадение называет место, ожидание и то, что пришло.');
      for (const value of ['2026-10-01T09:00:00Z', '2024-02-29T23:59:59.123Z']) same(moment(value), { ok: true, value }, `moment принимает ${value} и возвращает её же.`);
      for (const value of ['2026-02-30T09:00:00Z', '2023-02-29T00:00:00Z', '2026-13-01T00:00:00Z', '2026-10-01', '01.10.2026', '1', 1790000000000, null]) ok(!moment(value).ok, `moment принял ${JSON.stringify(value)}. Нужны дата и время ISO с Z на конце, и такой день должен быть в календаре.`);
      const role = oneOf('ADMIN', 'USER');
      same([role('USER'), problems(role('GUEST', 'role')), role('toString').ok], [{ ok: true, value: 'USER' }, ['role | ADMIN, USER | "GUEST"'], false], 'oneOf перечисляет допустимые слова в порядке описания.');
      same([nullable(text)(null), nullable(text)('а'), problems(nullable(text)(undefined, 'note'))], [{ ok: true, value: null }, { ok: true, value: 'а' }, ['note | строка | undefined']], 'nullable разрешает только null. Отсутствие поля — по-прежнему ошибка.');
    },
    shapes: solution => {
      const { count, list, record, text } = solution, person = record({ name: text, age: count });
      const read = value => unchanged(person, value, 'Схема не меняет то, что проверяет.');
      same(read({ name: 'Ольга', age: 30, secret: 42 }), { ok: true, value: { name: 'Ольга', age: 30 } }, 'Подходящий объект: только поля из схемы.');
      same(problems(person({ age: '30' })), ['name | строка | undefined', 'age | целое число от нуля | "30"'], 'Названы все неподходящие поля, а не только первое.');
      same([null, 'текст', []].map(value => problems(person(value, 'author'))), [['author | объект | null'], ['author | объект | "текст"'], ['author | объект | []']], 'null, строка и массив — не объект.');
      same([list(text)([]), list(text)(['а'])], [{ ok: true, value: [] }, { ok: true, value: ['а'] }], 'Пустой массив подходит.');
      same(problems(list(text)({}, 'items')), ['items | массив | {}'], 'Вместо массива пришёл объект.');
      same(problems(list(person)([{ name: 'а', age: 1 }, { name: 2, age: 1 }, { name: 'в' }], 'items')), ['items[1].name | строка | 2', 'items[2].age | целое число от нуля | undefined'], 'Путь ведёт до поля внутри элемента. Собраны несовпадения со всех элементов.');
      same(problems(record({ page: record({ size: count }) })({ page: { size: -1 } })), ['page.size | целое число от нуля | -1'], 'Вложенные имена соединяет точка, в начале её нет.');
    },
    issue: solution => {
      need(solution, 'issueSchema', 'pageOf', 'issuePageSchema');
      const wrong = startingIssues().map(value => [value.id, solution.issueSchema(value)]).filter(([, result]) => !result.ok);
      ok(!wrong.length, `Схема отвергла настоящую заявку ${wrong[0]?.[0]}: ${problems(wrong[0]?.[1] ?? { ok: true })}.`);
      const cases = [[issue({ id: 7 }), 'id'], [issue({ title: null }), 'title'], [without(issue(), 'description'), 'description'], [issue({ status: 'NEW' }), 'status'], [issue({ priority: 'URGENT' }), 'priority'], [issue({ createdAt: '01.10.2026' }), 'createdAt']];
      for (const [value, field] of cases) { const result = solution.issueSchema(value); same(result.ok ? [] : result.problems.map(({ path }) => path), [field], `Заявка с неверным полем ${field}: схема называет именно его.`); }
      const page = { items: [issue()], total: 32, page: 0, size: 10 };
      same(solution.issuePageSchema({ ...page, sort: 'new' }), { ok: true, value: page }, 'Страница заявок: items, total, page, size.');
      same(problems(solution.issuePageSchema({ ...page, items: [issue(), issue({ status: 'NEW' })], total: '32' })), ['items[1].status | OPEN, IN_PROGRESS, DONE | "NEW"', 'total | целое число от нуля | "32"'], 'Несовпадения страницы и её заявок собраны вместе.');
      same(solution.pageOf(solution.text)({ items: ['а'], total: 1, page: 0, size: 10 }), { ok: true, value: { items: ['а'], total: 1, page: 0, size: 10 } }, 'pageOf описывает страницу любых элементов.');
    },
    response: async solution => {
      need(solution, 'BadResponse', 'checked', 'explain', 'canRetry');
      const { of, throwError } = await import('rxjs'), { HttpErrorResponse } = await import('@angular/common/http'), { BadResponse, canRetry, checked, explain, issueSchema } = solution;
      const good = await outcome(of({ ...issue(), secret: 1 }).pipe(checked(issueSchema)));
      ok(!good.error, `Подошедший ответ проходит дальше. Сейчас вместо него ошибка: ${good.error?.message}.`);
      same(good.value, issue(), 'Дальше идёт проверенная заявка, уже без лишних полей.');
      const { error } = await outcome(of(without(issue({ status: 'NEW', id: 7, title: null }), 'createdAt')).pipe(checked(issueSchema)));
      ok(error instanceof BadResponse, `Неподходящий ответ — ошибка BadResponse. Сейчас: ${error ? `${error.name}: ${error.message}` : 'значение прошло'}.`);
      same([error.name, error.problems.map(({ path }) => path)], ['BadResponse', ['id', 'title', 'status', 'createdAt']], 'BadResponse хранит все несовпадения.');
      same(error.message, 'id: ожидалось строка, получено 7; title: ожидалось строка, получено null; status: ожидалось OPEN, IN_PROGRESS, DONE, получено "NEW"; и ещё 1', 'Сообщение для консоли: первые три несовпадения и сколько осталось.');
      same(new BadResponse([{ path: '', expected: 'объект', actual: null }]).message, 'ответ: ожидалось объект, получено null', 'Пустой путь — это весь ответ. Остатка нет, и о нём не сказано.');
      const refusal = new HttpErrorResponse({ status: 503, error: { message: 'Сервер перегружен.' } });
      same([explain(error), explain(refusal), explain(new HttpErrorResponse({ status: 0 }))], ['Сервер ответил в незнакомом виде. Обновите страницу: возможно, вышла новая версия.', 'Сервер перегружен.', 'Нет связи с сервером.'], 'Человеку — что делать, без имён полей. Остальные отказы объясняются как раньше.');
      same([canRetry(error), canRetry(refusal)], [false, true], 'Повтор не исправит незнакомый ответ, но поможет при перегрузке.');
      same((await outcome(throwError(() => refusal).pipe(checked(issueSchema)))).error, refusal, 'Отказ сервера checked пропускает как есть.');
    },
    api: async solution => {
      need(solution, 'IssueApi');
      const http = await server({ hold: true }), { provideHttpClient } = await import('@angular/common/http'), api = await service(solution.IssueApi, provideHttpClient(), ...http.providers);
      const ask = given => { const answer = outcome(api.list()); http.last().answer(given); return answer; };
      const good = await ask();
      same([http.log(), good.value?.items.length, good.value?.total], [['GET /api/issues'], 10, 32], 'Настоящая страница сервера проходит проверку.');
      const { error } = await ask({ status: 200, body: { items: [without(issue({ created: issue().createdAt }), 'createdAt')], total: 1, page: 0, size: 10 } });
      ok(error instanceof solution.BadResponse && error.problems[0].path === 'items[0].createdAt', 'Сервер переименовал createdAt. IssueApi.list() отвечает ошибкой BadResponse, а не страницей без дат.');
      ok((await ask({ status: 503, body: { message: 'Занят.' } })).error?.status === 503, 'Отказ сервера остаётся отказом сервера.');
    },
  }, 'schema.ts', ['schema.ts', 'issue.schema.ts', 'bad-response.ts', 'issue-api.ts']),
};
