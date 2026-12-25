// The tools behind npm.cmd run practice:release. The release itself is long: it is run by hand and by the learner.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';
import { pipeline } from '../practice/release/release.mjs';
import { smoke } from '../practice/release/smoke.mjs';

const root = resolve(import.meta.dirname, '..');

test('a release stops at the first step that fails', async () => {
  const done = [], lines = [], step = (name, result) => [name, async () => { done.push(name); if (result instanceof Error) throw result; return result; }];
  assert.equal(await pipeline([step('a', true), step('b', true)], line => lines.push(line)), true);
  assert.equal(await pipeline([step('c', true), step('d', false), step('e', true)], line => lines.push(line)), false);
  assert.equal(await pipeline([step('f', new Error('Порт занят')), step('g', true)], line => lines.push(line)), false);
  assert.deepEqual(done, ['a', 'b', 'c', 'd', 'f']);
  assert.match(lines.join('\n'), /не прошёл шаг «d»[^]*Порт занят[^]*не прошёл шаг «f»/);
});

const year = 'max-age=31536000, public, immutable', policy = "default-src 'self'; style-src 'self' 'unsafe-inline'";
const page = '<!doctype html><html><head><link rel="stylesheet" href="styles-ABCD1234.css"></head><body><app-root></app-root><link rel="modulepreload" href="chunk-ABCD1234.js"><script src="main-ABCD1234.js" type="module"></script></body></html>';

/** What a good release answers; `change` spoils one answer. */
async function site(t, change = {}) {
  const good = {
    page: { status: 200, headers: { 'Cache-Control': 'no-cache', 'Content-Security-Policy': policy, ETag: '"one"' }, body: page },
    file: { status: 200, headers: { 'Cache-Control': year }, body: '' },
    old: { status: 404 }, map: { status: 404 }, api: { status: 401 }, crash: { status: 400 },
  };
  const server = createServer((request, response) => {
    const { url, method, headers } = request;
    const kind = url === '/api/crashes' && method === 'POST' ? 'crash' : url.startsWith('/api/') ? 'api' : url.endsWith('.map') ? 'map' : url.includes('OLD00000') ? 'old' : url.includes('.') ? 'file' : 'page';
    const { status, headers: given = {}, body = '' } = { ...good[kind], ...change[kind] };
    const known = given.ETag ? headers['if-none-match'] === given.ETag : given['Last-Modified'] && new Date(headers['if-modified-since'] ?? NaN) >= new Date(given['Last-Modified']);
    if (kind === 'page' && known) return response.writeHead(304).end();
    response.writeHead(status, given).end(body);
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
}

test('the first requests accept a good release and name every kind of trouble', async t => {
  const lines = [];
  assert.equal(await smoke(await site(t), line => lines.push(line)), true, lines.join('\n'));
  const cases = {
    'хранят год страницу': [{ page: { headers: { 'Cache-Control': year, 'Content-Security-Policy': policy } } }, /Cache-Control у страницы/],
    'CSP нет': [{ page: { headers: { 'Cache-Control': 'no-cache' } } }, /нет Content-Security-Policy/],
    'обработчик в странице': [{ page: { body: page.replace('<link rel="stylesheet" href="styles-ABCD1234.css">', '<link rel="stylesheet" href="styles-ABCD1234.css" media="print" onload="this.media=\'all\'">') } }, /CSP запретит[^]*onload=/],
    'скрипт в странице': [{ page: { body: page.replace('<app-root>', '<script>start()</script><app-root>') } }, /CSP запретит[^]*<script>/],
    'сравнивают даты': [{ page: { headers: { 'Cache-Control': 'no-cache', 'Content-Security-Policy': policy, 'Last-Modified': new Date(0).toUTCString() } } }, /сравнивает даты/],
    'файлы не хранят': [{ file: { headers: { 'Cache-Control': 'no-cache' } } }, /Cache-Control у \/styles-ABCD1234\.css/],
    'файла сборки нет': [{ file: { status: 404 } }, /GET \/styles-ABCD1234\.css: 404/],
    'вместо файла страница': [{ old: { status: 200, body: page } }, /chunk-OLD00000\.js должен отвечать 404/],
    'карта открыта': [{ map: { status: 200, body: '{}' } }, /исходный код/],
    'API открыт': [{ api: { status: 200, body: '[]' } }, /без входа должен отвечать 401/],
    'отчёты не принимают': [{ crash: { status: 403 } }, /POST \/api\/crashes[^]*403/],
  };
  for (const [name, [change, expected]] of Object.entries(cases)) {
    const said = [];
    assert.equal(await smoke(await site(t, change), line => said.push(line)), false, name);
    const failed = said.filter(line => line.startsWith('✗'));
    assert.equal(failed.length, 1, `${name}:\n${said.join('\n')}`);
    assert.match(failed[0], expected, name);
  }
});

test('a place from a stack is translated into a line of the source', async t => {
  const folder = join(root, '.cache/shop', randomUUID()), run = place => new Promise(done => execFile(process.execPath, [join(root, 'practice/release/where.mjs'), place], (error, stdout, stderr) => done({ code: error?.code ?? 0, text: stdout + stderr })));
  t.after(() => rm(folder, { recursive: true, force: true, maxRetries: 5 }));
  await mkdir(folder, { recursive: true });
  const source = 'export function first() { return 1; }\nexport function broken(order: { total?: { value: number } }) {\n  return order.total!.value;\n}\n', name = `main-${randomUUID().slice(0, 8).toUpperCase()}.js`;
  const { outputFiles } = await build({ stdin: { contents: source, loader: 'ts', sourcefile: 'shop.ts' }, minify: true, format: 'esm', sourcemap: 'external', outfile: name, write: false });
  await writeFile(join(folder, `${name}.map`), outputFiles.find(({ path }) => path.endsWith('.map')).text);
  const [line, column] = [1, outputFiles.find(({ path }) => path.endsWith('.js')).text.indexOf('.value') + 2];
  const { code, text } = await run(`at t.broken (http://127.0.0.1:4306/${name}:${line}:${column})`);
  assert.equal(code, 0, text);
  assert.match(text, /shop\.ts:3:/);
  assert.match(text, /^> +3 {2} {2}return order\.total!\.value;$/m);
  assert.match((await run('main-NONE0000.js:1:1')).text, /Карты для main-NONE0000\.js нет/);
  assert.match((await run('что-то')).text, /Укажите место из стека/);
});
