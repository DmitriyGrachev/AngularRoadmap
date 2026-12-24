// Запуск из корня курса: node practice/foundations/w5-03-ex1/examples.ts

interface Book {
  id: string;
  title: string;
  year: number;
}

const books: Book[] = [
  { id: '1', title: 'Чистый код', year: 2008 },
  { id: '2', title: 'Рефакторинг', year: 1999 },
];

/** T — «какой придёт»: компилятор подставит его сам из аргумента. */
function last<T>(items: readonly T[]): T | undefined {
  return items.at(-1);
}
console.log(last(books)?.title, last([5, 7]));

/** K — одно из имён полей T, поэтому опечатка в имени не пройдёт. */
function sortBy<T, K extends keyof T>(items: readonly T[], key: K): T[] {
  return [...items].sort((a, b) => a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0);
}
console.log(sortBy(books, 'year').map(book => book.year));

// Новые типы выводятся из Book. Изменится Book — изменятся и они.
type NewBook = Omit<Book, 'id'>;
type BookPatch = Partial<NewBook>;

const draft: NewBook = { title: 'Паттерны', year: 1994 };
const patch: BookPatch = { year: 2018 };
console.log({ id: '3', ...draft, ...patch });

/** Коробка с историей: одна реализация для любых значений. */
function createHistory<T>(initial: T) {
  const values: T[] = [initial];
  return {
    current: (): T => values[values.length - 1],
    push: (value: T) => { values.push(value); },
    undo: () => { if (values.length > 1) values.pop(); },
  };
}
const title = createHistory('Черновик');
title.push('Готово');
title.push('Опечатка');
title.undo();
console.log(title.current().toUpperCase());

// Обещание вместо проверки: тип указан, а данных с таким полем нет.
const promised = JSON.parse('{"name":"Анна"}') as Book;
console.log(promised.title);
