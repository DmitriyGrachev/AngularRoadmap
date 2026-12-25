// Готовый файл: выпускает новую версию, пока у вас открыта прежняя. Запуск: npm.cmd run practice:ui -- w19-03 --release
import { spawn } from 'node:child_process';
import { cp, readdir, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { createInterface } from 'node:readline';

const root = join(import.meta.dirname, '../../..'), folder = join(root, '.cache/shop');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
/** Имя с хешем: другое содержимое — другое имя. Такой файл можно хранить вечно. */
const HASHED = /-[A-Z0-9]{8}\.(js|css)$/;

/** Настоящая сборка для людей. Карта кода остаётся на диске, наружу её не отдаём. */
async function build(number) {
  const args = ['build', 'ui', '--source-map', '--define', `RELEASE='${number}'`];
  const child = spawn(process.execPath, [join(root, 'node_modules/@angular/cli/bin/ng.js'), ...args], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
  let output = '';
  child.stdout.on('data', part => { output += part; });
  if (await new Promise(done => child.on('close', done))) { console.log(output); process.exit(1); }
  await rm(join(folder, number), { recursive: true, force: true });
  await cp(join(root, 'dist/ui/browser'), join(folder, number), { recursive: true });
}

console.log('Собираю две версии…');
await build('1');
await build('2');
let release = '1';

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://127.0.0.1'), parts = [];
  for await (const part of request) parts.push(part);
  if (pathname === '/api/crashes') { console.log('СБОЙ', JSON.parse(Buffer.concat(parts).toString('utf8'))); return response.writeHead(204).end(); }
  if (pathname.startsWith('/api/')) return response.writeHead(500, { 'X-Request-Id': Math.random().toString(16).slice(2, 10), 'Content-Type': 'application/problem+json' }).end('{"status":500}');
  // Адрес без точки знает только маршрутизатор Angular.
  const name = extname(pathname) ? pathname.slice(1) : 'index.html';
  const body = name.endsWith('.map') ? null : await readFile(join(folder, release, name)).catch(() => null);
  if (!body) { console.log(`404  ${pathname}`); return response.writeHead(404).end(); }
  response.writeHead(200, { 'Content-Type': TYPES[extname(name)] ?? 'application/octet-stream', 'Cache-Control': HASHED.test(name) ? 'public, max-age=31536000, immutable' : 'no-cache' }).end(body);
});
server.on('error', error => { console.error(error.code === 'EADDRINUSE' ? 'Порт 4306 занят: остановите practice:ui в другом окне.' : error.message); process.exit(1); });
server.listen(4306, '127.0.0.1', async () => {
  console.log(`Версия 1: http://127.0.0.1:4306\nОткройте страницу, потом вернитесь сюда и нажмите Enter: версия 1 исчезнет с сервера, появится версия 2.\nФайлы: ${(await readdir(join(folder, '1'))).filter(name => name.endsWith('.js')).join(', ')}`);
});
createInterface({ input: process.stdin }).on('line', async () => {
  release = release === '1' ? '2' : '1';
  console.log(`Теперь на сервере версия ${release}: ${(await readdir(join(folder, release))).filter(name => name.endsWith('.js')).join(', ')}`);
});
