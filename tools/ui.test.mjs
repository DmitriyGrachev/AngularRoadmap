import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { assemble } from './learn.mjs';
import { compileSolution } from './solution-loader.mjs';
import { selectLesson } from './ui.mjs';

const root = resolve(import.meta.dirname, '..');
const { exercises } = JSON.parse(await readFile(join(root, 'content/curriculum.json'), 'utf8'));
const chosen = exercises.filter(item => item.workspacePath.startsWith('practice/ui/') && (!process.env.LESSON || item.id.startsWith(`${process.env.LESSON}-`)));
const folder = join(root, '.cache/previews', randomUUID());

test('every preview compiles with the starter and with the author solution', { concurrency: Math.max(1, Math.min(4, availableParallelism() - 1)) }, async t => {
  t.after(() => rm(folder, { recursive: true, force: true }));
  await Promise.all(chosen.flatMap(exercise => [['starter', join(root, exercise.workspacePath, 'starter')], ['author', join(root, 'author/solutions', exercise.id)]].map(([name, overlay]) => t.test(`${exercise.id}, ${name}`, async () => {
    const work = join(folder, name, exercise.id);
    await assemble(root, exercise, overlay, work);
    await compileSolution(join(work, 'preview.ts'), join(work, 'out'));
  }))));
});

test('the preview app is pointed at one lesson; an unknown lesson is explained', async t => {
  const target = join(folder, 'select');
  await mkdir(target, { recursive: true }); t.after(() => rm(folder, { recursive: true, force: true }));
  assert.equal(await selectLesson('w6-01', { target }), 'w6-01');
  assert.match(await readFile(join(target, 'current.ts'), 'utf8'), /export const config[^]*export \{ Preview \} from '\.\.\/w6-01-ex1\/preview'/);
  await assert.rejects(selectLesson('w99-01', { target }), /Укажите занятие[^]*w6-01 — /);
  await selectLesson('w6-01', { target, author: true });
  const files = await readdir(join(target, '.author/w6-01-ex1'));
  assert.ok(files.includes('issues.ts') && files.includes('app.ts') && !files.includes('starter'));
  assert.ok(!await access(join(root, 'practice/ui/w6-01-ex1/.author')).then(() => true, () => false));
});
