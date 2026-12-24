// Запуск из корня курса: node practice/foundations/w4-03-ex1/examples.mjs
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Имитация запроса: пишет в журнал начало и конец. */
function makeLoader(log) {
  return async (name, ms, fail = false) => {
    log.push(`${name}…`);
    await wait(ms);
    if (fail) throw new Error(`${name}: отказ`);
    log.push(`${name}✓`);
    return name.toUpperCase();
  };
}

// По очереди: второй запрос начинается после ответа на первый.
const one = [], loadOne = makeLoader(one);
await loadOne('курс', 30);
await loadOne('тема', 10);
console.log('по очереди:', one.join(' '));

// Вместе: оба ушли сразу, ждём последнего. Порядок результатов — как в списке.
const two = [], loadTwo = makeLoader(two);
const results = await Promise.all([loadTwo('курс', 30), loadTwo('тема', 10)]);
console.log('вместе:', two.join(' '), results);

// Один отказ: all теряет всё, allSettled рассказывает о каждом.
const three = makeLoader([]);
console.log(await Promise.all([three('курс', 5), three('тема', 5, true)]).catch(error => error.message));
const settled = await Promise.allSettled([three('курс', 5), three('тема', 5, true)]);
console.log(settled.map(item => item.status === 'fulfilled' ? item.value : item.reason.message));

// Ловушка: forEach не ждёт асинхронную функцию.
const four = [], loadFour = makeLoader(four);
['а', 'б'].forEach(async name => { await loadFour(name, 5); });
console.log('после forEach:', four.join(' '));
await wait(20);
