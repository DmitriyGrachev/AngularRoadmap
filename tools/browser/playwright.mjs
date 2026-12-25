// Runs the learner's Playwright specs against the finished tracker and its damaged versions.
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { access, cp, mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { ok } from '../lesson-targets/define.mjs';
// The compiler and the bundler are heavy, and every check of every exercise reads this file: they are imported where they are needed.

const root = resolve(import.meta.dirname, '../..'), cli = join(root, 'node_modules/@playwright/test/cli.js');
const NO_BROWSER = 'Браузера для тестов ещё нет. Поставьте его один раз: npx.cmd playwright install chromium. Не скачивается — возьмите установленный Edge: $env:BROWSER = \'msedge\'.';
const EMPTY = /^$|No tests found/;
const plain = text => text.replace(/\u001b\[[\d;]*m/g, '');

/** At most a few browsers at once: every one of them wants a core. */
const limit = Math.max(1, Math.min(3, availableParallelism() - 1)), queue = [];
let busy = 0;
async function inTurn(run) {
  if (busy >= limit) await new Promise(next => queue.push(next));
  busy += 1;
  try { return await run(); } finally { busy -= 1; queue.shift()?.(); }
}

/** One run of the spec: { titles: [{ title, line }], passed, failed: [{ title, reason }], stopped }. `only` is a line of the spec. */
export async function runSpec({ folder, spec, pages, change, delay, only, list = false }) {
  const { trackerServer } = await import('./tracker-server.mjs');
  const directory = join(root, '.cache/solutions', randomUUID()), { url, close } = await trackerServer({ pages, change, delay });
  try {
    await mkdir(directory, { recursive: true });
    for (const name of await readdir(folder)) if (/\.(ts|json)$/.test(name) && (name === spec || !/\.spec\.ts$/.test(name))) await cp(join(folder, name), join(directory, name));
    const args = ['test', '--config', join(directory, 'playwright.config.ts'), '--trace', 'off', '--reporter', 'json', '--retries', '0', '--output', join(directory, 'results'), ...(list ? ['--list'] : change ? ['--max-failures', '1'] : []), ...(only ? [`${spec}:${only}`] : [])];
    // A check may itself run inside a test runner; the nested one must not notice that.
    const { NODE_TEST_CONTEXT, CI, FORCE_COLOR, ...env } = process.env;
    const output = await new Promise(done => execFile(process.execPath, [cli, ...args], { cwd: directory, timeout: 90_000, maxBuffer: 1 << 26, env: { ...env, TRACKER_URL: url, PLAYWRIGHT_FORCE_TTY: '0' } }, (error, stdout, stderr) => done({ stdout, stderr })));
    let report;
    try { report = JSON.parse(output.stdout.slice(output.stdout.indexOf('{'))); } catch { return { titles: [], passed: 0, failed: [], stopped: plain(output.stderr || output.stdout).trim().split('\n').slice(0, 4).join('\n') || 'Playwright не ответил.' }; }
    const tests = [], walk = suite => { for (const { title, line, tests: runs } of suite.specs ?? []) tests.push({ title, line, results: runs.flatMap(({ results }) => results) }); (suite.suites ?? []).forEach(walk); };
    report.suites.forEach(walk);
    const reasonOf = ({ errors = [], error }) => plain(errors[0]?.message ?? error?.message ?? '').split('\n').filter(line => line.trim() && !/^\s*(>\s*)?\d+ \||^\s*\|/.test(line)).slice(0, 4).map(line => line.trim()).join(' ');
    const failed = tests.flatMap(({ title, results }) => results.filter(({ status }) => !['passed', 'skipped'].includes(status)).slice(0, 1).map(result => ({ title, reason: reasonOf(result) })));
    const missing = JSON.stringify(report).includes('Executable doesn\'t exist');
    const trouble = plain(report.errors?.[0]?.message ?? '').split('\n').slice(0, 3).join('\n');
    return { titles: tests.map(({ title, line }) => ({ title, line })), passed: tests.filter(({ results }) => results.some(({ status }) => status === 'passed')).length, failed, stopped: missing ? NO_BROWSER : tests.length ? '' : EMPTY.test(trouble) ? `В файле ${spec} нет ни одного теста.` : trouble };
  } finally { await close(); await rm(directory, { recursive: true, force: true, maxRetries: 5 }); }
}

const listed = failed => failed.map(({ title, reason }) => `    «${title}»: ${reason}`).join('\n');

/** Reads the spec as text: what a run would not show. */
async function honest(folder, spec, minimum) {
  const path = join(folder, spec), { default: ts } = await import('typescript');
  await access(path).catch(() => { throw new Error(`Не найден файл ${spec}.`); });
  const program = ts.createProgram([path], { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: ['node'], typeRoots: [join(root, 'node_modules/@types')], strict: true, noEmit: true, skipLibCheck: true });
  const file = program.getSourceFile(path), checker = program.getTypeChecker(), at = node => file.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  const [first] = [...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file)];
  ok(!first, first && `${spec}:${file.getLineAndCharacterOfPosition(first.start).line + 1} — TS${first.code}: ${ts.flattenDiagnosticMessageText(first.messageText, '\n').split('\n')[0]}`);
  const forgotten = [], off = [], sleeps = [];
  const look = node => {
    if (ts.isExpressionStatement(node) && !ts.isAwaitExpression(node.expression) && !ts.isVoidExpression(node.expression) && checker.getTypeAtLocation(node.expression).getProperty('then')) forgotten.push(at(node));
    if (ts.isPropertyAccessExpression(node) && ['only', 'skip', 'fixme'].includes(node.name.text) && /^test\b/.test(node.expression.getText())) off.push(at(node));
    if (ts.isCallExpression(node) && /(^|\.)(waitForTimeout|setTimeout)$/.test(node.expression.getText())) sleeps.push(at(node));
    ts.forEachChild(node, look);
  };
  look(file);
  ok(!off.length, `Строка ${off[0]}: тест выключен (only, skip или fixme). Проверка принимает только полный набор.`);
  ok(!forgotten.length, `Строка ${forgotten[0]}: действие запущено, но его никто не ждёт. Тест пойдёт дальше, а оно выполнится неизвестно когда. Добавьте await.`);
  ok(!sleeps.length, `Строка ${sleeps[0]}: пауза на глаз. На медленной машине её не хватит, на быстрой она крадёт время. Ждите то, что увидит человек: expect(…) повторяет проверку сам.`);
  const { titles, stopped } = await runSpec({ folder, spec, pages: folder, list: true });
  ok(!stopped, stopped);
  ok(titles.length >= minimum, `Сейчас тестов: ${titles.length}, нужно не меньше ${minimum}: по одному на обещание.`);
}

/**
 * Checks for a spec that the learner writes about the author's `application`. `broken` lists damaged versions:
 * { id: ['the broken promise', 'main.js' | 'styles.css', from, to] }; without `from` the text is added to the end of the file.
 */
export function browserSuite({ application, spec, minimum, broken }) {
  const outcomes = new Map(), pages = async () => (await import('./bundle.mjs')).readyPages({ source: join(root, 'author/solutions', application) });
  const damage = ([, file, from, to]) => (name, text) => name !== file ? text : from ? text.replace(from, () => to) : `${text}\n${to}`;
  /** Looked at before the run: a defect that did not get into the page would look like a page the tests accept, or a broken server like a caught one. */
  const applicable = async (ready, [, file, from]) => ok(!from || (await readFile(join(ready, file), 'utf8')).split(from).length === 2, `Проверка устарела: в ${file} нет единственного «${from}».`);
  /** Every version is tried once, whoever asks first. An error waits until somebody asks for the result. */
  const start = (directory, name, { defect, ...options } = {}) => {
    const key = `${directory} ${name}`;
    if (!outcomes.has(key)) outcomes.set(key, pages().then(async ready => {
      if (defect) await applicable(ready, defect);
      return inTurn(() => runSpec({ folder: directory, spec, pages: ready, change: defect && damage(defect), ...options }));
    }).then(result => ({ result }), error => ({ error })));
    return outcomes.get(key);
  };
  const outcome = async (...given) => { const { result, error } = await start(...given); if (error) throw error; ok(!result.stopped, result.stopped); return result; };
  /** What the right version says comes first. After it every chosen check may start at once: they do not depend on each other. */
  const accepted = async (directory, { only = [] }) => {
    const { titles, passed, failed } = await outcome(directory, 'right'), wanted = name => !only.length || only.includes(name);
    ok(!failed.length && passed >= minimum, 'Сначала добейтесь, чтобы тесты проходили на исправном трекере: смотрите проверку accepts.');
    if (wanted('slow')) start(directory, 'slow', { delay: 300 });
    if (wanted('alone')) titles.forEach(({ line }) => start(directory, `line ${line}`, { only: line }));
    for (const [name, defect] of Object.entries(broken)) if (wanted(`catches-${name}`)) start(directory, name, { defect });
    return titles;
  };
  return {
    honest: ({ directory }) => honest(directory, spec, minimum),
    accepts: async ({ directory }) => { const { passed, failed } = await outcome(directory, 'right'); ok(!failed.length, `Трекер исправен, а тесты падают:\n${listed(failed)}`); ok(passed >= minimum, `Прошло тестов: ${passed}, нужно не меньше ${minimum}.`); },
    slow: async ({ directory }, context) => { await accepted(directory, context); const { failed } = await outcome(directory, 'slow'); ok(!failed.length, `Трекер исправен, но сервер отвечает на 0,3 секунды позже, и тесты падают. Где-то вы не ждёте, а надеетесь успеть:\n${listed(failed)}`); },
    alone: async ({ directory }, context) => {
      const titles = await accepted(directory, context), results = await Promise.all(titles.map(({ line }) => outcome(directory, `line ${line}`))), failed = results.flatMap(result => result.failed);
      ok(!failed.length, `Эти тесты проходят только после других, а по одному падают. Каждый готовит данные сам:\n${listed(failed)}`);
    },
    ...Object.fromEntries(Object.entries(broken).map(([name, [promise]]) => [`catches-${name}`, async ({ directory }, context) => {
      await accepted(directory, context);
      ok((await outcome(directory, name)).failed.length > 0, `Ваши тесты приняли испорченный трекер. Нарушенное обещание: ${promise}`);
    }])),
  };
}
