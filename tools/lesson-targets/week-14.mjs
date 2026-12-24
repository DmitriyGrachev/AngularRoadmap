import { deferred, frozen, need, ok, rejected, same, tick } from './define.mjs';
import { component } from './render.mjs';
import { play } from './rx.mjs';

/** Requests that the check answers one by one. `began` is the order of starts, `signals` are what the workers received. */
function lanes(count) {
  const gates = Array.from({ length: count }, deferred), began = [], signals = [];
  return { gates, began, signals, worker: (item, index, signal) => { began.push(item); signals[index] = signal; return gates[index].promise; } };
}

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
};
