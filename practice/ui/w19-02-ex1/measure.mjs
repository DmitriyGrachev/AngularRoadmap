// Готовый файл: измеряет собранную страницу в настоящем браузере. Запуск: npm.cmd run practice:ui -- w19-02 --measure
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { launch } from '../../../tools/browser/page.mjs';

const root = join(import.meta.dirname, '../../..'), pages = join(root, 'dist/ui/browser'), notes = join(root, '.cache/measure/w19-02.json');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, REPEATS = 5;
/** Середина, а не среднее: один случайный рывок её не сдвинет. */
const median = values => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

const server = createServer(async (request, response) => {
  const name = request.url === '/' ? 'index.html' : request.url.slice(1);
  try { response.writeHead(200, { 'Content-Type': TYPES[extname(name)] }).end(await readFile(join(pages, name))); } catch { response.writeHead(404).end(); }
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const browser = await launch();

/** Открывает страницу заново: чистый браузер, пустой кеш. */
async function open() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.addInitScript(() => {
    /** Ждёт, пока браузер нарисует кадр: rAF срабатывает перед рисованием, сообщение приходит после. */
    window.painted = () => new Promise(done => requestAnimationFrame(() => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => done(performance.now()); port2.postMessage(null); }));
    const look = () => document.querySelector('.row') ? window.painted().then(time => { window.openedAt = time; }) : requestAnimationFrame(look);
    look();
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.openedAt);
  return page;
}
/** Сколько миллисекунд был занят главный поток, пока выполнялось действие. */
async function busy(page, action) {
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  const spent = async () => (await session.send('Performance.getMetrics')).metrics.find(({ name }) => name === 'TaskDuration').value * 1000;
  const before = await spent();
  await action();
  return await spent() - before;
}

const opening = [], letters = [], result = {};
for (let turn = 0; turn < REPEATS; turn++) {
  const page = await open();
  opening.push(await page.evaluate(() => window.openedAt));
  // От ввода буквы до кадра, на котором человек видит ответ.
  letters.push(await page.evaluate(async () => {
    const field = document.querySelector('.query'), started = performance.now();
    field.value = 'к';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    return await window.painted() - started;
  }));
  await page.close();
}
const page = await open(), area = await page.locator('.rows').boundingBox();
result['Страница открылась, мс'] = median(opening);
result['Ответ на букву в поиске, мс'] = median(letters);
result['Мышь прошла десять строк: работы, мс'] = await busy(page, async () => { for (let line = 0; line < 10; line++) { await page.mouse.move(area.x + 300, area.y + 18 + 37 * line); await page.waitForTimeout(50); } });
result['Шесть секунд покоя: работы, мс'] = await busy(page, () => page.waitForTimeout(6000));
result['Элементов на странице'] = await page.evaluate(() => document.querySelectorAll('*').length);
result['Скриптов до первого показа, КБ'] = await page.evaluate(() => performance.getEntriesByType('resource').filter(({ name }) => name.endsWith('.js')).reduce((sum, { decodedBodySize }) => sum + decodedBodySize, 0) / 1024);
await browser.close();
server.close();

const runs = await readFile(notes, 'utf8').then(JSON.parse, () => []);
runs.push(Object.fromEntries(Object.entries(result).map(([name, value]) => [name, Math.round(value)])));
await mkdir(join(root, '.cache/measure'), { recursive: true });
await writeFile(notes, JSON.stringify(runs));
const [first] = runs, last = runs.at(-2), now = runs.at(-1), cell = value => String(value ?? '').padStart(10);
console.log(`\n${''.padEnd(38)}${runs.length > 1 ? cell('впервые') : ''}${runs.length > 2 ? cell('прошлый') : ''}${cell('сейчас')}`);
for (const name of Object.keys(now)) console.log(`${name.padEnd(38)}${runs.length > 1 ? cell(first[name]) : ''}${runs.length > 2 ? cell(last[name]) : ''}${cell(now[name])}`);
console.log('\nИзмеряйте одно изменение за раз. Начать счёт заново — удалите .cache/measure.');
