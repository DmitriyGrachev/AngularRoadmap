import { fork } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile, rename, mkdtemp, cp, rm } from 'node:fs/promises';
import { resolve, dirname, join, relative, isAbsolute } from 'node:path';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { validateCurriculum, validateReport } from '../shared/domain.ts';
import { targets, runTarget } from './targets.mjs';
import { compiledDirectory, loadSolution } from './solution-loader.mjs';

const thisFile = fileURLToPath(import.meta.url);
const projectRoot = resolve(dirname(thisFile), '..');

/** Keeps the machine responsive: every check is a separate process, so their number is limited. */
export async function inParallel(items, run, limit = Math.max(1, Math.min(4, availableParallelism() - 1))) {
  const results = [], queue = [...items.entries()];
  let failure;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (!failure && queue.length) {
      const [index, item] = queue.shift();
      try { results[index] = await run(item); } catch (error) { failure ??= { error }; }
    }
  }));
  // Rethrown only after running checks have stopped, so the caller can clean up safely.
  if (failure) throw failure.error;
  return results;
}

export function deriveOutcome(exercise, checks, execution = 'completed') {
  if (execution === 'interrupted') return 'interrupted';
  if (execution !== 'completed' || !checks.length || new Set(checks.map(c => c.id)).size !== checks.length || exercise.requiredCheckIds.some(id => !checks.some(check => check.id === id)) || checks.some(check => !exercise.requiredCheckIds.includes(check.id))) return 'error';
  return checks.every(check => check.status === 'passed') ? 'passed' : 'failed';
}

/** Divides a long list of checks between processes. The learner's tests are checked by one shared run of Vitest, so those checks stay together. */
export function split(ids, count) {
  const tests = ids.filter(id => /^(own|accepts|catches-.+)$/.test(id)), rest = ids.filter(id => !tests.includes(id)), size = tests.length ? count - 1 : count;
  if (size < 1 || count < 2) return [ids];
  return [...Array.from({ length: size }, (_, part) => rest.filter((id, index) => index % size === part)), tests].filter(part => part.length);
}

/** `only` lists the checks to run; an empty list means all of them.
 * An endless loop is silence: no check begins for `limitMs`. A slow computer merely takes longer, so the whole run may last three times as long. */
async function execute(solutionFile, targetKey, executable, limitMs, only) {
  let pid;
  try { return await new Promise(resolveResult => {
    let payload, stderr = '', output = '', timedOut = false, finished = false; const started = [];
    const child = fork(thisFile, ['--worker', solutionFile, targetKey, ...only], { execPath: executable, execArgv: ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'], stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true });
    pid = child.pid;
    const stop = () => { timedOut = true; child.kill(); }, whole = setTimeout(stop, limitMs * 3);
    // Components are compiled before the first check, and that is the longest silence of all.
    let silence = setTimeout(stop, targets[targetKey].kind === 'component' ? limitMs * 3 : limitMs);
    const finish = value => { if (!finished) { finished = true; clearTimeout(whole); clearTimeout(silence); resolveResult(value); } };
    child.stderr.on('data', data => { stderr = (stderr + data.toString()).slice(-4000); });
    child.stdout.on('data', data => { output = (output + data.toString()).slice(0, 4000); });
    child.on('message', message => {
      if (!message.started) { payload = message; return; }
      started.push(message.started); clearTimeout(silence); silence = setTimeout(stop, limitMs);
    });
    child.on('error', error => finish({ execution: 'error', checks: [], detail: `Не удалось запустить Node: ${error.message}` }));
    child.on('close', (code, signal) => {
      if (timedOut || signal || !payload) finish({ execution: 'interrupted', checks: [], detail: timedOut ? `Проверка остановлена по времени${started.length ? ` на «${started.at(-1)}»` : ''}: похоже на бесконечный цикл.${started.length > 1 ? ` До этого закончились: ${started.slice(0, -1).join(', ')}.` : ''}` : `Процесс завершился без полного результата (${signal ?? code}). ${stderr}` });
      else if (payload.error) finish({ execution: 'error', checks: [], detail: payload.error });
      else if (code !== 0 || !Array.isArray(payload.checks)) finish({ execution: 'error', checks: [], detail: 'Инструмент проверки вернул некорректный результат.' });
      else finish({ execution: 'completed', checks: payload.checks, detail: '', output });
    });
  }); } finally {
    // Removed here and not by the check itself, which may have been stopped halfway.
    if (pid) await rm(compiledDirectory(pid), { recursive: true, force: true, maxRetries: 5 });
  }
}

async function loadCurriculum(root, supplied) {
  const value = supplied ?? JSON.parse(await readFile(join(root, 'content/curriculum.json'), 'utf8'));
  const validation = validateCurriculum(value);
  if (!validation.ok) throw new Error(validation.errors.join('\n'));
  return validation.value;
}

export async function runExercise(id, options = {}) {
  const root = resolve(options.root ?? projectRoot), curriculum = await loadCurriculum(root, options.curriculum);
  const exercise = curriculum.exercises.find(item => item.id === id && item.mode === 'automated');
  if (!exercise) throw new Error(`Неизвестное автоматическое упражнение ${id}.`);
  const target = Object.hasOwn(targets, exercise.targetKey) ? targets[exercise.targetKey] : undefined;
  if (!target) throw new Error(`Неизвестный targetKey ${exercise.targetKey}.`);
  const source = options.solutionPath ?? join(root, exercise.workspacePath, target.solutionFile);
  const ids = Object.keys(target.checks), only = options.only ? ids.filter(options.only) : [];
  if (options.only && !only.length) throw new Error(`Такой проверки нет. Есть: ${ids.join(', ')}.`);
  const parts = split(only.length ? only : ids, Math.min(options.parts ?? target.parts ?? 1, availableParallelism() - 1));
  const runs = await Promise.all(parts.map(part => execute(resolve(source), exercise.targetKey, options.executable ?? process.execPath, options.timeoutMs ?? target.timeoutMs ?? 20000, parts.length > 1 || only.length ? part : [])));
  const run = {
    execution: runs.find(({ execution }) => execution !== 'completed')?.execution ?? 'completed', detail: runs.map(({ detail }) => detail).filter(Boolean).join('\n'), output: runs.map(({ output = '' }) => output).join(''),
    checks: runs.flatMap(({ checks }) => checks).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)),
  };
  if (only.length) return { partial: true, total: ids.length, checks: run.checks, output: run.output, detail: run.detail };
  let report = { schemaVersion: 1, runId: randomUUID(), exerciseId: id, assessmentRevision: exercise.assessmentRevision, finishedAt: new Date().toISOString(), outcome: deriveOutcome(exercise, run.checks, run.execution), checks: run.checks };
  const validation = validateReport(report, curriculum);
  if (!validation.ok) report = { ...report, outcome: 'error', checks: [] };
  let reportPath;
  if (options.writeReport !== false) {
    const reports = join(root, 'practice/reports'); await mkdir(reports, { recursive: true });
    reportPath = join(reports, `${id}-${report.runId}.json`);
    const temporary = `${reportPath}.tmp`; await writeFile(temporary, `${JSON.stringify(report, null, 2)}\n`, { flag: 'wx' }); await rename(temporary, reportPath);
  }
  return { report, reportPath, output: run.output ?? '', detail: run.detail || (!validation.ok ? validation.errors.join('\n') : '') };
}

/** The learner's folder with other files laid over it: the starter or the author's answer. Ready files come from the exercise itself.
 * `optional` files exist only at some stages of an application: they stay if the overlay has them. */
export async function assemble(root, exercise, overlay, destination, optional = []) {
  await cp(join(root, exercise.workspacePath), destination, { recursive: true, filter: source => !/[\\/](starter|dist|node_modules)$/.test(source) });
  await cp(overlay, destination, { recursive: true });
  for (const file of optional) if (!existsSync(join(overlay, file))) await rm(join(destination, file), { force: true });
}

export async function verifyAuthor(options = {}) {
  const root = resolve(options.root ?? projectRoot), curriculum = await loadCurriculum(root, options.curriculum);
  // Local ancestry preserves package resolution; whole exercise directories preserve relative imports.
  const temporary = await mkdtemp(join(projectRoot, '.author-verify-')), reports = [];
  try {
    reports.push(...await inParallel(curriculum.exercises.filter(item => item.mode === 'automated'), async exercise => {
      const target = targets[exercise.targetKey];
      if (!target) throw new Error(`Неизвестный targetKey ${exercise.targetKey}.`);
      const destination = join(temporary, exercise.id);
      await assemble(root, exercise, join(root, 'author/solutions', exercise.id), destination, target.optional);
      const result = await runExercise(exercise.id, { root, curriculum, solutionPath: join(destination, target.solutionFile), writeReport: false, parts: 1 });
      if (result.report.outcome !== 'passed') throw new Error(`Эталон ${exercise.id} не прошёл: ${JSON.stringify(result.report.checks)} ${result.detail}`);
      return result.report;
    }));
    return reports;
  } finally {
    const child = relative(projectRoot, resolve(temporary));
    if (isAbsolute(child) || child.startsWith('..') || !child.startsWith('.author-verify-') || dirname(resolve(temporary)) !== projectRoot) throw new Error('Отказ от очистки вне временного каталога проверки.');
    await rm(temporary, { recursive: true, force: true, maxRetries: 5 });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === thisFile) {
  if (process.argv[2] === '--worker') {
    const send = message => new Promise(done => process.send(message, done)), unhandled = [];
    // A forgotten await in the solution is a finding for the current check, not a crash of the tool.
    for (const event of ['unhandledRejection', 'uncaughtException']) process.on(event, error => unhandled.push(error));
    try {
      const checks = await runTarget(process.argv[4], await loadSolution(targets[process.argv[4]], process.argv[3]), { solutionFile: process.argv[3], unhandled, only: process.argv.slice(5), progress: id => send({ started: id }) });
      await send({ checks });
    } catch (error) { await send({ error: `Ошибка загрузки решения: ${error.message}` }); }
    // A timer left by the solution must not turn a finished check into a timeout.
    process.exit(0);
  } else {
    try {
      if (process.argv[2] === 'verify-author') { const reports = await verifyAuthor(); console.log(`Эталоны проверены: ${reports.length}. Файлы ученика сохранены.`); }
      else if (process.argv[2] === 'check' && [4, 5].includes(process.argv.length)) {
        const [, , , given, part] = process.argv, id = /^w\d+-(\d\d|workshop)$/.test(given) ? `${given}-ex1` : given;
        const { report, reportPath, detail, output, partial, total, checks = report?.checks } = await runExercise(id, part ? { only: name => name.includes(part) } : {});
        const passed = partial ? checks.length > 0 && checks.every(({ status }) => status === 'passed') : report.outcome === 'passed';
        if (output.trim()) console.log(`Вывод console.log из решения:\n${output.trimEnd()}\n`);
        if (!partial) console.log(`Результат: ${report.outcome}`);
        for (const check of checks) console.log(`${check.status}: ${check.id} — ${check.message}`);
        if (detail) console.log(detail);
        console.log(partial ? `Часть проверок: ${checks.length} из ${total}. Отчёт появится после полной проверки.` : `Отчёт: ${reportPath}`); process.exitCode = passed ? 0 : 1;
      } else throw new Error('Команды: npm.cmd run learn -- check <exerciseId> [часть имени проверки] | npm.cmd run learn -- verify-author');
    } catch (error) { console.error(error.message); process.exitCode = 1; }
  }
}
