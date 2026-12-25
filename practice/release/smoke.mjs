// Готовый файл: первые запросы к новому выпуску. Данных они не меняют, поэтому годятся и для настоящего сервера.
// Запуск: node practice/release/smoke.mjs http://127.0.0.1:8080
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function need(condition, message) { if (!condition) throw new Error(message); }

/** Скрипт прямо в странице или обработчик в атрибуте: onload="…". */
const INLINE = /<script(?![^>]*\ssrc=)[^>]*>|<[a-z][^>]*\son[a-z]+=/i;

export async function smoke(address, print = console.log) {
  const ask = (path, options = {}) => fetch(new URL(path, address), { signal: AbortSignal.timeout(10_000), ...options });
  const cache = answer => answer.headers.get('Cache-Control') ?? 'нет';
  let html = '', files = [], ok = true;

  const checks = {
    'Страница открывается по прямой ссылке, и её каждый раз сверяют': async () => {
      const answer = await ask('/issues/ISS-032');
      html = await answer.text();
      files = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(([, name]) => name);
      need(answer.status === 200 && files.length > 0, `GET /issues/ISS-032: статус ${answer.status}, файлов сборки в ответе ${files.length}. Соберите трекер: npx.cmd ng build issue-tracker.`);
      need(/no-cache|no-store/.test(cache(answer)), `Cache-Control у страницы: ${cache(answer)}. Браузер может показать старую и не спросить.`);
      const policy = answer.headers.get('Content-Security-Policy');
      need(policy, 'У страницы нет Content-Security-Policy.');
      need(policy.includes("script-src 'self' 'unsafe-inline'") || !INLINE.test(html), `CSP запретит то, что лежит прямо в странице: ${INLINE.exec(html)?.[0]}`);
    },
    // Браузер, который помнит страницу более нового выпуска, присылает обратно её метку и дату.
    'После отката прежняя страница дойдёт': async () => {
      const { headers } = await ask('/issues'), known = { ...(headers.has('ETag') ? { 'If-None-Match': '"newer"' } : {}), ...(headers.has('Last-Modified') ? { 'If-Modified-Since': new Date(Date.now() + 86_400_000).toUTCString() } : {}) };
      need((await ask('/issues', { headers: known })).status === 200, 'Сервер ответил 304 браузеру, который помнит другую страницу: он сравнивает даты. Нужна метка содержимого, ETag.');
    },
    'Файлы сборки на месте и хранятся год': async () => {
      for (const name of files) {
        const answer = await ask(`/${name}`);
        need(answer.status === 200, `GET /${name}: ${answer.status}. Страница на него ссылается.`);
        need(cache(answer).includes('immutable'), `Cache-Control у /${name}: ${cache(answer)}. Имя с хешем, хранить можно год.`);
      }
    },
    'Файла прежней версии нет: 404, а не страница': async () => need((await ask('/chunk-OLD00000.js')).status === 404, 'GET /chunk-OLD00000.js должен отвечать 404: иначе браузер получит страницу вместо скрипта.'),
    'Карта исходного кода осталась у нас': async () => need((await ask(`/${files.find(name => name.startsWith('main-'))}.map`)).status === 404, 'Файл .map доступен всем, а в нём исходный код.'),
    'Без входа API ничего не отдаёт': async () => need((await ask('/api/issues')).status === 401, 'GET /api/issues без входа должен отвечать 401.'),
    // Слишком длинный отчёт сервер отвергнет, и в журнал ничего не попадёт.
    'Отчёты о сбоях принимают': async () => {
      const { status } = await ask('/api/crashes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'x'.repeat(301) }) });
      need(status === 400, `POST /api/crashes со слишком длинным отчётом: ${status}, а нужен 400.`);
    },
  };

  for (const [name, check] of Object.entries(checks)) {
    const trouble = await check().then(() => null, error => error);
    print(trouble ? `✗ ${name}\n  ${trouble.message}` : `✓ ${name}`);
    ok &&= !trouble;
  }
  return ok;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await smoke(process.argv[2] ?? 'http://127.0.0.1:8080') ? 0 : 1;
