// Запуск из корня курса: node practice/foundations/w4-01-ex1/examples.mjs
const log = [];

// Имитация загрузки: ответ придёт позже, успешно или с ошибкой.
function loadBooks(fail) {
  return new Promise((resolve, reject) => {
    log.push('запрос ушёл');
    setTimeout(() => {
      if (fail) reject(new Error('Нет связи'));
      else resolve(['Чистый код', 'Грокаем алгоритмы']);
    }, 20);
  });
}

async function show(fail) {
  log.push('загрузка');
  try {
    const books = await loadBooks(fail);
    log.push(`книг: ${books.length}`);
  } catch (error) {
    log.push(`ошибка: ${error.message}`);
  } finally {
    log.push('индикатор убран');
  }
}

const first = show(false);
log.push('код после вызова show');
await first;
await show(true);
console.log(log.join('\n'));

// Без await в переменной лежит сам Promise, а не данные.
const books = loadBooks(false);
console.log(books instanceof Promise, books.length, (await books).length);
