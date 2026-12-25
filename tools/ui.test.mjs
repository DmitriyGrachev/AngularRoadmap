import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { assemble } from './learn.mjs';
import { compileSolution } from './solution-loader.mjs';
import { selectLesson } from './ui.mjs';

const root = resolve(import.meta.dirname, '..');
const { exercises } = JSON.parse(await readFile(join(root, 'content/curriculum.json'), 'utf8'));
const chosen = exercises.filter(item => item.workspacePath.startsWith('practice/ui/') && (!process.env.LESSON || item.id.startsWith(`${process.env.LESSON}-`)));
const folder = join(root, '.cache/previews', randomUUID());

test('every preview compiles with the starter and with the author solution', { concurrency: Math.max(1, Math.min(4, availableParallelism() - 1)) }, async t => {
  t.after(() => rm(folder, { recursive: true, force: true, maxRetries: 5 }));
  await Promise.all(chosen.flatMap(exercise => [['starter', join(root, exercise.workspacePath, 'starter')], ['author', join(root, 'author/solutions', exercise.id)]].map(([name, overlay]) => t.test(`${exercise.id}, ${name}`, async () => {
    const work = join(folder, name, exercise.id);
    await assemble(root, exercise, overlay, work);
    await compileSolution(work, ['preview.ts'], join(work, 'out'));
  }))));
});

test('the preview app is pointed at one lesson; an unknown lesson is explained', async t => {
  const target = join(folder, 'select');
  await mkdir(target, { recursive: true }); t.after(() => rm(folder, { recursive: true, force: true, maxRetries: 5 }));
  assert.equal(await selectLesson('w6-01', { target }), 'w6-01');
  assert.match(await readFile(join(target, 'current.ts'), 'utf8'), /export const config[^]*export \{ Preview \} from '\.\.\/w6-01-ex1\/preview'/);
  // The settings may live in a file of their own, as in a real application.
  await selectLesson('w10-workshop', { target });
  assert.match(await readFile(join(target, 'current.ts'), 'utf8'), /export \{ config \} from '\.\.\/w10-workshop-ex1\/preview'/);
  await assert.rejects(selectLesson('w99-01', { target }), /Укажите занятие[^]*w6-01 — /);
  await selectLesson('w6-01', { target, author: true });
  const files = await readdir(join(target, '.author/w6-01-ex1'));
  assert.ok(files.includes('issues.ts') && files.includes('app.ts') && !files.includes('starter'));
  assert.ok(!await access(join(root, 'practice/ui/w6-01-ex1/.author')).then(() => true, () => false));
});

test('ready files that repeat an earlier result are the same as its author solution', async () => {
  const files = await readdir(join(root, 'practice/ui'), { recursive: true }), different = [];
  for (const file of files.filter(name => name.endsWith('.ts') && !name.startsWith('src'))) {
    const text = await readFile(join(root, 'practice/ui', file), 'utf8'), [line, id] = /^\/\/ Готовый файл: итог занятия (w\d+-\d\d)\.\n/.exec(text) ?? [];
    if (!id) continue;
    const original = await readFile(join(root, 'author/solutions', `${id}-ex1`, basename(file)), 'utf8').catch(() => null);
    if (original !== text.slice(line.length)) different.push(`${file} ≠ ${id}`);
  }
  assert.deepEqual(different, []);
});
