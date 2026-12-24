// Запуск из корня курса: node practice/foundations/w5-01-ex1/examples.ts
// Проверка типов:        npx.cmd tsc -p practice/foundations/w5-01-ex1

type Genre = 'NOVEL' | 'SCIENCE' | 'POETRY';

interface Author {
  name: string;
}

interface Book {
  id: string;
  title: string;
  genre: Genre;
  author: Author | null; // поле есть всегда, автор может быть неизвестен
  year?: number;         // поля может не быть
  tags: readonly string[];
}

const books: Book[] = [
  { id: '1', title: 'Чистый код', genre: 'SCIENCE', author: { name: 'Роберт Мартин' }, year: 2008, tags: ['код'] },
  { id: '2', title: 'Слово о полку Игореве', genre: 'POETRY', author: null, tags: [] },
];

function caption(book: Book): string {
  const author = book.author?.name ?? 'автор неизвестен';
  const year = book.year === undefined ? '' : `, ${book.year}`;
  return `${book.title} — ${author}${year}`;
}

function find(id: string): Book | undefined {
  return books.find(book => book.id === id);
}

for (const book of books) console.log(caption(book));

const missing = find('9');
console.log(missing === undefined ? 'Такой книги нет' : missing.title);

// Типы исчезли: во время выполнения книга — обычный объект.
console.log(typeof books[0], Object.keys(books[1]).join(' '));
