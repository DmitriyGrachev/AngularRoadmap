// Запуск из корня курса: node practice/foundations/w4-02-ex1/examples.mjs
// Пример сам поднимает маленький сервер, поэтому Java API здесь не нужен.
import { createServer } from 'node:http';

const server = createServer((request, response) => {
  if (request.url === '/slow') return; // ответа не будет
  const found = request.url === '/books/1';
  response.writeHead(found ? 200 : 404, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(found ? { id: 1, title: 'Чистый код' } : { message: 'Книга не найдена' }));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

async function readBook(path, options) {
  const response = await fetch(base + path, options);
  const body = await response.json();
  return `${response.status} ${response.ok} ${body.title ?? body.message}`;
}

console.log(await readBook('/books/1'));
console.log(await readBook('/books/9')); // сервер ответил, поэтому ошибки fetch нет

const failure = action => action.then(() => 'удача', error => error.name);
console.log(await failure(fetch('http://127.0.0.1:1/')));                       // соединения нет

const controller = new AbortController();
const waiting = failure(fetch(`${base}/slow`, { signal: controller.signal }));
controller.abort();
console.log(await waiting);                                                     // отменили сами
console.log(await failure(fetch(`${base}/slow`, { signal: AbortSignal.timeout(50) }))); // не дождались

server.closeAllConnections();
server.close();
