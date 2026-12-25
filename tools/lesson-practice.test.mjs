import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { access, readFile, readdir, rm } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { lessonTargets } from './lesson-targets/index.mjs';
import { assemble, runExercise } from './learn.mjs';

// LESSON=w7 or LESSON=w7-01 narrows the run while a lesson is being written.
const root = resolve(import.meta.dirname, '..');
const curriculum = JSON.parse(await readFile(join(root, 'content/curriculum.json'), 'utf8'));
const chosen = Object.entries(lessonTargets).filter(([id]) => !process.env.LESSON || id.startsWith(`${process.env.LESSON}-`));
const exists = path => access(path).then(() => true, () => false);
const author = id => join(root, 'author/solutions', id);
/** Where the learner begins: the starter copy or, for a next stage of the tracker, the finished previous stage. */
const beginning = (exercise, target) => target.startFrom ? author(target.startFrom) : join(root, exercise.workspacePath, 'starter');

test('every lesson exercise is registered, documented and has a starter copy', async () => {
  for (const [id, target] of chosen) {
    const exercise = curriculum.exercises.find(item => item.id === id);
    assert.ok(exercise, `${id}: нет в каталоге`);
    assert.deepEqual(exercise.requiredCheckIds, Object.keys(target.checks), id);
    assert.deepEqual(exercise.editablePaths, target.editablePaths, id);
    const folder = join(root, exercise.workspacePath);
    assert.ok((await readFile(join(folder, 'README.md'), 'utf8')).includes(`npm.cmd run learn -- check ${id}`), `${id}: README без команды проверки`);
    for (const path of target.editablePaths) {
      assert.ok(await exists(join(folder, path)), `${id}: нет ${path}`);
      assert.ok(await exists(join(beginning(exercise, target), path)), `${id}: нет исходного ${path}`);
    }
    for (const path of [...target.editablePaths, ...target.creates ?? []]) assert.ok(await exists(join(author(id), path)), `${id}: нет эталона ${path}`);
  }
});

test('ready files are the same in the exercise, its starter and the author solution', async () => {
  for (const [id, target] of chosen) {
    const exercise = curriculum.exercises.find(item => item.id === id), folder = target.startFrom ? author(target.startFrom) : join(root, exercise.workspacePath);
    for (const copy of [target.startFrom ? [] : join(folder, 'starter'), author(id)].flat()) {
      for (const entry of await readdir(copy, { recursive: true, withFileTypes: true })) {
        const path = relative(copy, join(entry.parentPath, entry.name)).replaceAll('\\', '/');
        if (!entry.isFile() || target.editablePaths.includes(path) || target.creates?.includes(path)) continue;
        // A stage may bring ready files of its own: the previous stage does not have them, the exercise does.
        const original = [folder, join(root, exercise.workspacePath)].map(place => join(place, path));
        const ready = await exists(original[0]) ? original[0] : original[1];
        assert.ok(await exists(ready), `${id}: лишний файл ${path} в ${relative(root, copy)}`);
        assert.equal(await readFile(join(copy, path), 'utf8'), await readFile(ready, 'utf8'), `${id}: готовый файл ${path} отличается в ${relative(root, copy)}`);
      }
    }
  }
});

test('starters run but fail; author solutions pass', { concurrency: Math.max(1, Math.min(4, availableParallelism() - 1)) }, async t => {
  const folder = join(root, '.cache/assembled', randomUUID());
  t.after(() => rm(folder, { recursive: true, force: true, maxRetries: 5 }));
  await Promise.all(chosen.map(([id, target]) => t.test(id, async () => {
    const exercise = curriculum.exercises.find(item => item.id === id);
    const run = async (name, overlay) => {
      await assemble(root, exercise, overlay, join(folder, name, id), target.optional);
      return runExercise(id, { curriculum, solutionPath: join(folder, name, id, target.solutionFile), writeReport: false });
    };
    const starter = await run('starter', beginning(exercise, target));
    assert.equal(starter.report.outcome, 'failed', `${id}, заготовка: ${starter.detail} ${JSON.stringify(starter.report.checks, null, 1)}`);
    for (const check of starter.report.checks.filter(item => item.status === 'failed')) {
      assert.match(check.message, /[а-яё]{3}/i, `${id}/${check.id}: сообщение не объясняет, что исправить: ${check.message}`);
      assert.doesNotMatch(check.message, /week-\d\d\.mjs/, `${id}/${check.id}: упала сама проверка, а не код ученика: ${check.message}`);
    }
    const answer = await run('author', author(id));
    assert.equal(answer.report.outcome, 'passed', `${id}, эталон: ${answer.detail}\n${answer.report.checks.filter(item => item.status !== 'passed').map(item => `${item.id}: ${item.message}`).join('\n')}`);
  })));
});

test('no exercise folder is left without a registered check', async () => {
  const known = new Set(curriculum.exercises.map(item => item.workspacePath));
  for (const area of ['practice/foundations', 'practice/ui']) {
    if (!await exists(join(root, area))) continue;
    for (const entry of await readdir(join(root, area), { withFileTypes: true })) if (/^w\d+-.*-ex\d$/.test(entry.name)) assert.ok(known.has(`${area}/${entry.name}`), `${area}/${entry.name} не связан с уроком`);
  }
});
