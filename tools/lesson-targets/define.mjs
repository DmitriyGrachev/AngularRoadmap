import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inspect, isDeepStrictEqual } from 'node:util';

/** Registers one exercise. `kind` tells the loader how to run the learner's file; `library` names ready files whose exports the checks also need.
 * A stage of an application continues the author's previous stage (`startFrom`) and may add files (`creates`). `optional` files belong
 * only to some of the stages. `zone` loads zone.js first, the way an old application does. `parts` splits a long list of checks between several processes. */
export const target = (checks, { file = 'solution.mjs', kind = 'module', editablePaths = [file], library, timeoutMs, startFrom, creates, optional, zone, parts } = {}) =>
  Object.freeze({ solutionFile: file, kind, editablePaths, checks: Object.freeze(checks), ...(library ? { library } : {}), ...(timeoutMs ? { timeoutMs } : {}), ...(startFrom ? { startFrom } : {}), ...(creates ? { creates } : {}), ...(optional ? { optional } : {}), ...(zone ? { zone } : {}), ...(parts ? { parts } : {}) });

const show = value => inspect(value, { depth: 6, breakLength: 100, maxArrayLength: 12, maxStringLength: 240 });

export function ok(value, message) { if (!value) throw new Error(message); }
export function same(actual, expected, message) {
  if (!isDeepStrictEqual(actual, expected)) throw new Error(`${message}\n    ожидалось: ${show(expected)}\n    получено:  ${show(actual)}`);
}
/** Compares texts line by line and shows the first difference instead of two walls of text. */
export function sameText(actual, expected, message) {
  if (typeof actual !== 'string') throw new Error(`${message}\n    ожидалась строка, получено: ${show(actual)}`);
  const got = actual.split('\n'), want = expected.split('\n');
  const at = Array.from({ length: Math.max(got.length, want.length) }, (_, index) => index).find(index => got[index] !== want[index]);
  if (at !== undefined) throw new Error(`${message}\n    строка ${at + 1}, ожидалось: ${want[at] === undefined ? '(строки нет)' : show(want[at])}\n    строка ${at + 1}, получено:  ${got[at] === undefined ? '(строки нет)' : show(got[at])}`);
}
/** Runs the action and returns the thrown error, so a check can examine it. */
export function thrown(action, message) {
  try { action(); } catch (error) { return error; }
  throw new Error(message);
}
export async function rejected(promise, message) {
  try { await promise; } catch (error) { return error; }
  throw new Error(message);
}
/** Deep-freezes test data: a solution that changes its input fails with a clear reason. */
export function frozen(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(frozen); }
  return value;
}
export function unchanged(action, data, message) {
  const before = structuredClone(data);
  let result;
  try { result = action(frozen(data)); } catch (error) {
    if (error instanceof TypeError && /read only|not extensible|Cannot (assign|add|delete)/.test(error.message)) throw new Error(`${message}\n    ${error.message}`);
    throw error;
  }
  same(data, before, message);
  return result;
}
/** An error of the learner's code with the file and line where it happened. */
export function describe(error) {
  const frame = /([\w.-]+\.(?:mjs|js|ts))(?:\?visit=\d+)?:(\d+):(\d+)/.exec((error?.stack ?? '').split('\n').slice(1).join('\n'));
  return `${(error?.name ?? 'Error').replace('ɵNotFound', 'Error')}: ${error?.message ?? error}${frame ? ` (${frame[1]}:${frame[2]})` : ''}`;
}
export const need = (solution, ...names) => {
  for (const name of names) if (solution[name] === undefined) throw new Error(`Не найден экспорт ${name}. Имя после export должно совпадать с README.`);
};
/** The application may write an expected failure to the console: that is for its programmer, not for the reader of the check. */
export const quiet = check => async (...given) => {
  const { error } = console;
  console.error = () => {};
  try { return await check(...given); } finally { console.error = error; }
};
export const tick = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
/** A promise whose outcome the check controls. */
export function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }
/** Runs a file of a project exercise exactly as the learner does. `args` go to Node, before the file. */
export const runFile = (project, file, args = []) => new Promise(done => {
  // The checks themselves may run inside node:test; a nested test run must not notice that.
  const { NODE_TEST_CONTEXT, ...env } = process.env;
  execFile(process.execPath, ['--disable-warning=ExperimentalWarning', ...args, join(project.directory, file)], { timeout: 15000, env }, (error, stdout, stderr) => done({ code: error ? error.code ?? 1 : 0, stdout: stdout.replaceAll('\r\n', '\n'), stderr }));
});
/** Imports one file of a project exercise; a broken import becomes a readable finding. */
export async function loadFile(project, file) {
  try { return await import(pathToFileURL(join(project.directory, file)).href); } catch (error) { throw new Error(`Файл ${file} не загружается: ${error.name}: ${error.message.replaceAll(project.directory, '.')}`); }
}
