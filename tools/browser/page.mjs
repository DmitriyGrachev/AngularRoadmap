// A page of practice/ui in a real browser, and ways to count what it does. Counting is steadier than timing: a slow machine does the same work.
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..'), site = 'http://lesson.test';
export const typeOf = name => TYPES[extname(name)] ?? 'application/octet-stream';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const START = `import { bootstrapApplication } from '@angular/platform-browser';
import * as lesson from './preview';
const { Preview, config } = lesson as { Preview: typeof lesson.Preview; config?: Parameters<typeof bootstrapApplication>[1] };
bootstrapApplication(Preview, config).catch(error => console.error(error));
`;

/** The browser of the learner: the one Playwright downloaded, an installed one by its name, or a file. */
export async function launch(args = []) {
  const { chromium } = await import('@playwright/test'), browser = process.env.BROWSER ?? '';
  try { return await chromium.launch({ args, ...(/[\\/]/.test(browser) ? { executablePath: browser } : browser ? { channel: browser } : {}) }); } catch (error) {
    if (/Executable doesn't exist|is not found/.test(error.message)) throw new Error('Браузера для проверки ещё нет. Поставьте его один раз: npx.cmd playwright install chromium. Не скачивается — возьмите установленный Edge: $env:BROWSER = \'msedge\'.');
    throw error;
  }
}

/** Builds the page of one exercise: preview.ts with everything it imports and the styles of practice/ui. `hashed` names files the way the CLI does. The caller removes `folder`. */
export async function buildPage(directory, { hashed = false } = {}) {
  const { bundle } = await import('./bundle.mjs'), folder = join(root, '.cache/solutions', randomUUID()), source = join(folder, 'source');
  await mkdir(folder, { recursive: true });
  try {
    await cp(directory, source, { recursive: true, filter: path => !/[\\/]starter$/.test(path) });
    await writeFile(join(source, 'start.ts'), START);
    for (const name of ['index.html', 'styles.css']) await cp(join(root, 'practice/ui/src', name), join(source, name));
    return { folder, pages: await bundle({ source, main: 'start.ts', index: 'index.html', styles: 'styles.css', production: true, hashed, out: folder }) };
  } catch (error) { await rm(folder, { recursive: true, force: true, maxRetries: 5 }); throw error; }
}

/** What the exercise's own code did during `action`: the busiest place of every function, busiest first. Loops count as well as calls. */
export async function work(page, own, action) {
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('Profiler.enable');
    await session.send('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
    await action();
    const { result } = await session.send('Profiler.takePreciseCoverage'), busy = new Map();
    for (const { url, functions } of result) for (const { functionName, ranges } of functions) {
      const source = own(url, ranges[0]);
      if (!source) continue;
      const name = functionName || `«${source.replace(/\s+/g, ' ').slice(0, 60)}${source.length > 60 ? '…' : ''}»`, times = Math.max(...ranges.map(({ count }) => count));
      if (times > 0) busy.set(name, Math.max(busy.get(name) ?? 0, times));
    }
    return [...busy].map(([name, times]) => ({ name, times })).sort((a, b) => b.times - a.times);
  } finally { await session.detach().catch(() => {}); }
}

/**
 * Opens the exercise and gives `visit` the page and its helpers. `prepare` runs before the page is opened.
 * `scripts` lists the scripts the page has asked for; `problems` — errors it did not handle. `server` makes a server of its own for every
 * visit: an object whose answer(request, name) returns { status, body, … }, 'abort' or nothing, which means a file of the build.
 */
export async function onPage({ pages }, visit, { prepare = () => {}, server = () => ({ answer: () => undefined }), viewport = { width: 1280, height: 900 } } = {}) {
  // An optimised function stops counting its calls, so the work is counted with the optimising compilers off.
  const browser = await launch(['--js-flags=--no-opt --no-maglev']), scripts = [], problems = [], own = await ownCode(pages), host = await server(pages);
  try {
    const page = await (await browser.newContext({ viewport })).newPage();
    page.setDefaultTimeout(10_000);
    page.on('pageerror', error => problems.push(error.message));
    page.on('console', message => { if (message.type() === 'error') problems.push(message.text()); });
    await page.route('**/*', async route => {
      const { origin, pathname } = new URL(route.request().url()), name = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
      if (origin !== site) return route.abort();
      if (name.endsWith('.js')) scripts.push(name);
      const given = await host.answer(route.request(), name);
      if (given === 'abort') return route.abort();
      try { await route.fulfill(given ?? { body: await readFile(join(pages, name)), contentType: typeOf(name) }); } catch { await route.fulfill({ status: 404 }).catch(() => {}); }
    });
    await prepare(page);
    await page.goto(`${site}/`);
    return await visit(page, { scripts, problems, host, work: action => work(page, own, action) });
  } finally { await browser.close(); }
}

/** Gives the text of a function when it comes from a file the learner edits, and nothing for libraries and ready files: esbuild writes the path of a module before its code. */
async function ownCode(pages, ready = /\/(preview|start)\.js$/) {
  const places = new Map();
  for (const name of await readdir(pages)) {
    if (!name.endsWith('.js') || name === 'compiler.js') continue;
    const text = await readFile(join(pages, name), 'utf8'), marks = [...text.matchAll(/^\/\/ (\S+\.m?js)$/gm)];
    places.set(name, { text, parts: marks.map((mark, index) => ({ from: mark.index, to: marks[index + 1]?.index ?? text.length, own: /\/compiled\//.test(mark[1]) && !ready.test(mark[1]) })) });
  }
  return (url, { startOffset, endOffset }) => {
    const script = places.get(url.slice(url.lastIndexOf('/') + 1));
    return script?.parts.some(({ from, to, own }) => own && startOffset >= from && startOffset < to) ? script.text.slice(startOffset, endOffset) : '';
  };
}

/** Waits until `probe` answers with something true and returns it. Playwright's own timeouts name selectors; a learner needs the promise. */
export async function until(message, probe, ms = 8000) {
  for (const end = Date.now() + ms; ;) {
    const found = await probe();
    if (found) return found;
    if (Date.now() > end) throw new Error(typeof message === 'function' ? await message() : message);
    await new Promise(done => setTimeout(done, 50));
  }
}

/** Checks that open the learner's page: `{ name: visit }` or `{ name: [visit, options of onPage] }`. The page is built once for a run; `shared` options go to every check. */
export function pageChecks(checks, { hashed, ...shared } = {}) {
  const built = new Map();
  const ready = directory => {
    if (!built.has(directory)) built.set(directory, buildPage(directory, { hashed }).then(page => { process.on('exit', () => rmSync(page.folder, { recursive: true, force: true, maxRetries: 5 })); return page; }));
    return built.get(directory);
  };
  return Object.fromEntries(Object.entries(checks).map(([name, check]) => {
    const [visit, options] = Array.isArray(check) ? check : [check];
    return [name, async ({ directory }) => { await onPage(await ready(directory), visit, { ...shared, ...options }); }];
  }));
}
