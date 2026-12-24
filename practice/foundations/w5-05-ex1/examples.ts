// Запуск из корня курса: node practice/foundations/w5-05-ex1/examples.ts

interface Book {
  id: string;
  title: string;
  year?: number;
}

/** Обещание: компилятор поверит, но никто ничего не проверил. */
const promised = JSON.parse('{ "id": 7 }') as Book;
console.log(typeof promised.id, promised.title);

/** Предикат: если функция вернула true, компилятор считает value словарём. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Проверка: либо настоящая книга, либо ошибка с объяснением. */
function parseBook(value: unknown): Book {
  if (!isRecord(value)) throw new Error('ожидался объект');
  const { id, title, year } = value;
  if (typeof id !== 'string') throw new Error(`id: ожидалась строка, получено ${JSON.stringify(id)}`);
  if (typeof title !== 'string') throw new Error(`title: ожидалась строка, получено ${JSON.stringify(title)}`);
  if (year !== undefined && typeof year !== 'number') throw new Error(`year: ожидалось число, получено ${JSON.stringify(year)}`);
  return { id, title, ...(year === undefined ? {} : { year }) };
}

for (const text of ['{ "id": "1", "title": "Чистый код", "secret": 42 }', '{ "id": 7 }', 'null', '{ "id": "2"']) {
  try {
    console.log('книга', parseBook(JSON.parse(text)));
  } catch (error) {
    console.log(error instanceof SyntaxError ? 'не JSON' : error instanceof Error ? error.message : 'неизвестная ошибка');
  }
}
