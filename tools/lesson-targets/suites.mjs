// Exercises where the learner writes tests: the tests must accept the right code and reject broken code.
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { access, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, posix, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import { compileSolution } from '../solution-loader.mjs';
import { ok, runFile } from './define.mjs';

const root = resolve(import.meta.dirname, '../..');
/** A defect may span several lines, and a file may come with the line endings of Windows. */
const textOf = async path => (await readFile(path, 'utf8')).replaceAll('\r\n', '\n');

/** `exercise` names the author solution to test, `test` is the learner's test file, `minimum` is the least number of tests. */
export function suite({ exercise, test, minimum, promises }) {
  async function run(project, change) {
    const directory = join(root, '.cache/solutions', randomUUID());
    await mkdir(directory, { recursive: true });
    try {
      await cp(join(root, 'author/solutions', exercise), directory, { recursive: true });
      await cp(join(project.directory, test), join(directory, test));
      if (change) {
        const path = join(directory, change.file), source = await textOf(path);
        if (!source.includes(change.from)) throw new Error(`Проверка устарела: в ${change.file} нет «${change.from}».`);
        await writeFile(path, source.replace(change.from, change.to));
      }
      const { stdout } = await runFile({ directory }, test, ['--test', '--test-reporter=tap']);
      return { passed: Number(/^# pass (\d+)/m.exec(stdout)?.[1] ?? 0), failed: [...stdout.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map(match => match[1]) };
    } finally { await rm(directory, { recursive: true, force: true, maxRetries: 5 }); }
  }
  return {
    accepts: async project => {
      const { passed, failed } = await run(project);
      ok(failed.length === 0, `На верной реализации ваши тесты падают: ${failed.map(name => `«${name}»`).join(', ')}. Сверьте ожидание с договором в README.`);
      ok(passed >= minimum, `Сейчас тестов: ${passed}. Договор обещает больше: ${promises}.`);
    },
    /** One broken promise: replaces a piece of the author's file and waits for a failing test. */
    catches: (promise, file, from, to) => async project => ok((await run(project, { file, from, to })).failed.length > 0, `Ваши тесты не заметили испорченную реализацию. Нарушенное обещание: ${promise}`),
  };
}

/** An application may bring its own file that runs before the tests, as `setupFiles` in angular.json. */
const SETUP = 'src/test-setup.ts', compiled = file => file.replace(/\.ts$/, '.js');
const setup = zone => `${zone ? "import 'zone.js';\nimport 'zone.js/testing';\n" : ''}import '@angular/compiler';
import '@angular/localize/init';
import { NgModule, provideZoneChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
const TestModule = NgModule({ providers: [${zone ? 'provideZoneChangeDetection()' : ''}] })(class {});
TestBed.initTestEnvironment([BrowserTestingModule, TestModule], platformBrowserTesting(), { errorOnUnknownElements: true, errorOnUnknownProperties: true });
`;

const LATE = 'Тесты не закончились за отведённое время: похоже на бесконечный цикл или ожидание, которое не кончается.';

/**
 * Runs spec files the way `ng test` does: the Angular compiler, Vitest, jsdom and TestBed. `folders` are copies of an application inside `source`.
 * Returns { folder: { passed, failed: [{ title, reason }], message } }.
 * Threads end together with the run. A process stuck in an endless loop would stay behind and keep a core busy.
 */
async function runSpecs(directory, folders, specs, { zone = false, until }) {
  const prepared = folders.filter(folder => existsSync(join(directory, 'source', folder, SETUP)));
  await compileSolution(join(directory, 'source'), [...folders.flatMap(folder => specs.map(spec => `${folder}/${spec}`)), ...prepared.map(folder => `${folder}/${SETUP}`)], join(directory, 'out'), { describe: file => file.replace(/^\w+\//, '') });
  for (const folder of prepared) for (const spec of specs) { const path = join(directory, 'out', folder, compiled(spec)); await writeFile(path, `import '${posix.relative(posix.dirname(spec), compiled(SETUP)).replace(/^(?!\.)/, './')}';\n${await readFile(path, 'utf8')}`); }
  await writeFile(join(directory, 'out/package.json'), '{"type":"module"}');
  await writeFile(join(directory, 'out/setup.js'), setup(zone));
  await writeFile(join(directory, 'out/vitest.config.js'), `export default { test: { environment: 'jsdom', globals: true, include: ${JSON.stringify(specs.map(spec => `*/${compiled(spec)}`))}, setupFiles: ['./setup.js'], pool: 'threads' } };`);
  const { killed } = await promisify(execFile)(process.execPath, [join(root, 'node_modules/vitest/vitest.mjs'), 'run', '--root', join(directory, 'out'), '--reporter=json', '--outputFile', join(directory, 'report.json')], { timeout: Math.max(1000, until - Date.now()), maxBuffer: 1 << 24, env: { ...process.env, NO_COLOR: '1' } }).catch(error => error);
  if (killed) throw new Error(LATE);
  const report = JSON.parse(await readFile(join(directory, 'report.json'), 'utf8')), results = Object.fromEntries(folders.map(folder => [folder, { passed: 0, failed: [], message: '' }]));
  for (const { name, assertionResults, message } of report.testResults) {
    const result = results[relative(join(directory, 'out'), name).split(/[\\/]/)[0]];
    result.passed += assertionResults.filter(test => test.status === 'passed').length;
    result.failed.push(...assertionResults.filter(test => test.status === 'failed').map(test => ({ title: test.title, reason: test.failureMessages[0]?.split('\n')[0] ?? '' })));
    // A file that does not even start counts as a failure: its tests noticed the damage in their own way.
    if (message && !assertionResults.length) { result.message ||= message; result.failed.push({ title: basename(name), reason: message.split('\n')[0] }); }
  }
  return results;
}
/** A missing spec file is a finding, not a broken tool. */
const present = async (folder, specs) => { for (const spec of specs) await access(join(folder, spec)).catch(() => { throw new Error(`Не найден файл тестов ${spec}.`); }); };
const listed = failed => failed.map(({ title, reason }) => `    «${title}»: ${reason}`).join('\n');

/** The learner's own spec files on the learner's own code. `depth` as in specSuite(). */
export const ownSpecs = (specs, { minimum, zone, depth = 0 }) => async (solution, { solutionFile, until }) => {
  const directory = join(root, '.cache/solutions', randomUUID()), folder = resolve(dirname(solutionFile), ...Array(depth).fill('..'));
  try {
    await cp(folder, join(directory, 'source/own'), { recursive: true });
    await present(folder, specs);
    const { own: { passed, failed } } = await runSpecs(directory, ['own'], specs, { zone, until });
    ok(!failed.length, `Ваши тесты падают на вашем же коде:\n${listed(failed)}`);
    ok(passed >= minimum, `Сейчас тестов: ${passed}, нужно не меньше ${minimum}.`);
  } finally { await rm(directory, { recursive: true, force: true, maxRetries: 5 }); }
};

/**
 * The same for Angular tests: `spec` is the learner's file or several files. `broken` lists damaged versions of the author's files:
 * { id: ['the broken promise', 'file.ts', 'from', 'to', …more triples] }. All versions are compiled and tested in one go. Returns ready checks.
 * `application` names a finished stage of an application instead of a single exercise; the learner's folder is then `depth` levels above the main file.
 */
export function specSuite({ exercise, application, spec, minimum, broken, zone = false, depth = 0 }) {
  const outcomes = new Map(), specs = [spec].flat();
  async function run(folder, until) {
    const directory = join(root, '.cache/solutions', randomUUID()), source = join(directory, 'source'), names = ['right', ...Object.keys(broken)];
    try {
      await present(folder, specs);
      for (const name of names) {
        // Ready files come from the exercise, the solution from the author, the tests from the learner.
        if (exercise) await cp(join(root, 'practice/ui', exercise), join(source, name), { recursive: true, filter: path => !/[\\/]starter$|\.spec\.ts$|preview\.ts$|example\.ts$/.test(path) });
        await cp(join(root, 'author/solutions', exercise ?? application), join(source, name), { recursive: true });
        for (const file of specs) await cp(join(folder, file), join(source, name, file));
        if (name === 'right') continue;
        const [, ...edits] = broken[name];
        for (let at = 0; at < edits.length; at += 3) {
          const [file, from, to] = edits.slice(at, at + 3), path = join(source, name, file), text = await textOf(path);
          if (!text.includes(from)) throw new Error(`Проверка устарела: в ${file} нет «${from}».`);
          await writeFile(path, text.replace(from, to));
        }
      }
      return await runSpecs(directory, names, specs, { zone, until });
    } finally { await rm(directory, { recursive: true, force: true, maxRetries: 5 }); }
  }
  const outcome = async (context, name) => {
    const folder = resolve(dirname(context.solutionFile), ...Array(depth).fill('..'));
    if (!outcomes.has(folder)) outcomes.set(folder, run(folder, context.until).catch(({ message }) => ({ stopped: message === LATE ? LATE : `Тесты не запустились. ${message}` })));
    const result = await outcomes.get(folder);
    ok(!result.stopped, name === 'right' ? result.stopped : 'Тесты не дали ответа: причина названа в проверке accepts.');
    return result[name];
  };
  return {
    accepts: async (solution, context) => {
      const { passed, failed, message } = await outcome(context, 'right');
      ok(!message, `Файл тестов не запустился: ${message}`);
      ok(!failed.length, `На правильной реализации ваши тесты падают:\n${listed(failed)}`);
      ok(passed >= minimum, `Сейчас тестов: ${passed}, нужно не меньше ${minimum}.`);
    },
    ...Object.fromEntries(Object.entries(broken).map(([name, [promise]]) => [`catches-${name}`, async (solution, context) => ok((await outcome(context, name)).failed.length > 0, `Ваши тесты приняли испорченную реализацию. Нарушенное обещание: ${promise}`)])),
  };
}
