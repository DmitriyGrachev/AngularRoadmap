import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { deriveOutcome, runExercise, split, verifyAuthor } from './learn.mjs';
import { validateReport } from '../shared/domain.ts';

const exercise = { id: 'w2-03-ex1', lessonId: 'w2-03', assessmentRevision: 1, mode: 'automated', workspacePath: 'practice/foundations/w2-03-ex1', editablePaths: ['solution.mjs'], requiredCheckIds: ['filter-open', 'immutable-input', 'empty-list', 'labels'], targetKey: 'foundations-w2-03' };
const curriculum = { schemaVersion: 1, lessons: [{ id: 'w2-03', week: 1, order: 4, title: 'Массивы', minutes: 120, contentPath: 'content/lessons/w2-03.md', prerequisites: [], readiness: 'ready', exerciseIds: [exercise.id] }], exercises: [exercise] };
const correct = 'export const filterIssues = (issues,status) => issues.filter(issue => issue.status === status); export const labelIssues = issues => issues.map(issue => `${issue.id}: ${issue.title}`);';

async function fixture(source, action) {
  const root = await mkdtemp(join(tmpdir(), 'learning-run-'));
  try {
    await mkdir(join(root, exercise.workspacePath), { recursive: true }); await writeFile(join(root, exercise.workspacePath, 'solution.mjs'), source);
    return await action(root);
  } finally { await rm(root, { recursive: true, force: true, maxRetries: 5 }); }
}

test('zero, missing and skipped required checks never pass', () => {
  assert.equal(deriveOutcome(exercise, []), 'error');
  assert.equal(deriveOutcome(exercise, [{ id: 'filter-open', status: 'passed', message: 'ok' }]), 'error');
  const complete = exercise.requiredCheckIds.map(id => ({ id, status: 'passed', message: 'ok' }));
  assert.equal(deriveOutcome(exercise, complete), 'passed'); complete[0].status = 'skipped'; assert.equal(deriveOutcome(exercise, complete), 'failed');
  assert.equal(deriveOutcome(exercise, complete, 'interrupted'), 'interrupted');
});
test('unfinished and wrong solutions fail rather than receive success', async () => {
  for (const source of ['export function filterIssues(){throw new Error("TODO: завершите упражнение")} export function labelIssues(){return []}', 'export const filterIssues = issues => issues; export const labelIssues = issues => issues;']) await fixture(source, async root => {
    const { report } = await runExercise(exercise.id, { root, curriculum }); assert.equal(report.outcome, 'failed'); assert.equal(report.checks.length, 4); assert.equal(validateReport(report, curriculum).ok, true);
  });
});
test('complete solution writes a valid unique report and leaves source intact', async () => fixture(correct, async root => {
  const sourceFile = join(root, exercise.workspacePath, 'solution.mjs');
  const first = await runExercise(exercise.id, { root, curriculum }); const second = await runExercise(exercise.id, { root, curriculum });
  assert.equal(first.report.outcome, 'passed'); assert.notEqual(first.report.runId, second.report.runId); assert.equal(validateReport(first.report, curriculum).ok, true);
  assert.deepEqual(JSON.parse(await readFile(first.reportPath, 'utf8')), first.report); assert.equal(await readFile(sourceFile, 'utf8'), correct);
  assert.equal((await readdir(join(root, 'practice/reports'))).length, 2);
}));
test('a long list of checks is divided between processes and put together in its own order', async () => {
  assert.deepEqual(split(['a', 'own', 'b', 'accepts', 'c', 'catches-x', 'd'], 3), [['a', 'c'], ['b', 'd'], ['own', 'accepts', 'catches-x']], 'checks of the learner’s tests share one process');
  assert.deepEqual([split(['a', 'b'], 1), split(['a'], 3), split(['own'], 2)], [[['a', 'b']], [['a']], [['own']]]);
  await fixture(correct, async root => {
    const { report } = await runExercise(exercise.id, { root, curriculum, parts: 3 }); assert.equal(report.outcome, 'passed'); assert.deepEqual(report.checks.map(({ id }) => id), exercise.requiredCheckIds);
    const { partial, checks, total } = await runExercise(exercise.id, { root, curriculum, only: name => name.includes('list') }); assert.deepEqual([partial, checks.map(({ id }) => id), total], [true, ['empty-list'], 4]);
    assert.equal((await readdir(join(root, 'practice/reports'))).length, 1, 'a part of the checks leaves no report'); await assert.rejects(runExercise(exercise.id, { root, curriculum, only: name => name === 'nothing' }), /Есть: filter-open/);
  });
});
test('syntax errors and missing runner are errors, while unfinished process is interrupted', async () => {
  await fixture('export const = ;', async root => { const { report } = await runExercise(exercise.id, { root, curriculum }); assert.equal(report.outcome, 'error'); assert.equal(report.checks.length, 0); });
  await fixture(correct, async root => { const { report } = await runExercise(exercise.id, { root, curriculum, executable: join(root, 'missing-node') }); assert.equal(report.outcome, 'error'); });
  await fixture('while(true){}', async root => { const { report } = await runExercise(exercise.id, { root, curriculum, timeoutMs: 200 }); assert.equal(report.outcome, 'interrupted'); });
  await fixture(correct.replace('issues.map(', 'issues.length === 0 ? [] : (() => { while (true) {} })().map('), async root => {
    const { report, detail } = await runExercise(exercise.id, { root, curriculum, timeoutMs: 1500 });
    assert.equal(report.outcome, 'interrupted'); assert.match(detail, /на «immutable-input».*До этого закончились: filter-open\./, 'the check that never ended is named');
  });
  await fixture('process.exit(0)', async root => { const { report } = await runExercise(exercise.id, { root, curriculum }); assert.equal(report.outcome, 'interrupted'); });
});
test('a slow computer is not an endless loop: only silence is limited', async () => {
  // Nine calls of 0.25 s: together they last longer than the limit of 1.5 s, but no check does alone.
  const slow = 'const work = () => { const end = Date.now() + 250; while (Date.now() < end); }; ' + correct.replaceAll('=> issues.', '=> (work(), issues).');
  await fixture(slow, async root => {
    const started = Date.now(), { report } = await runExercise(exercise.id, { root, curriculum, timeoutMs: 1500 });
    assert.equal(report.outcome, 'passed'); assert.ok(Date.now() - started > 1500);
  });
});
test('unknown exercise and tampered registry cannot launch commands', async () => fixture(correct, async root => {
  await assert.rejects(runExercise('unknown;echo unsafe', { root, curriculum }), /упражнение/);
  const invalid = structuredClone(curriculum); invalid.exercises[0].targetKey = 'echo unsafe';
  await assert.rejects(runExercise(exercise.id, { root, curriculum: invalid }), /targetKey/);
}));
test('author verification uses separate copy and never rewrites pupil source', async () => {
  const root = resolve(import.meta.dirname, '..'), file = join(root, exercise.workspacePath, 'solution.mjs');
  const before = await readFile(file, 'utf8'); const reports = await verifyAuthor({ root, curriculum });
  assert.equal(reports.length, 1); assert.equal(reports[0].outcome, 'passed'); assert.equal(await readFile(file, 'utf8'), before);
});
