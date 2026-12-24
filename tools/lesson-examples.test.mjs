import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { checkLesson, checkTypeScript, fences, findExcerpt } from './lesson-examples.mjs';

const root = resolve(import.meta.dirname, '..');
await mkdir(join(root, '.cache'), { recursive: true });

test('fences keep their info string and line', () => {
  assert.deepEqual(fences('a\n```js run\n1\n```\n\n```text\n2\n```'), [{ info: 'js run', code: '1', line: 2 }, { info: 'text', code: '2', line: 6 }]);
});
test('a wrong output, an unexpected type error and an altered excerpt are reported', async () => {
  const wrong = await checkLesson('sample', '```js run\nconsole.log(1 + 1);\n```\n```text\n3\n```');
  assert.equal(wrong.problems.length, 1); assert.match(wrong.problems[0], /sample\.md:1.*вывод отличается/s);
  const folder = await mkdtemp(join(root, '.cache/examples-'));
  try {
    assert.deepEqual(await checkTypeScript('const a: number = "x"; // ошибка\nconst b = 1;', folder, 0), []);
    assert.equal((await checkTypeScript('const a: number = "x";\nconst b = 1; // ошибка', folder, 1)).length, 2);
  } finally { await rm(folder, { recursive: true, force: true }); }
  assert.equal(findExcerpt('b\n…\nd', 'a\nb\nc\nd'), '');
  assert.match(findExcerpt('d\n…\nb', 'a\nb\nc\nd'), /порядок/);
  assert.match(findExcerpt('b\nx', 'a\nb\nc'), /отличающаяся строка: x/);
});

test('compiled output and quoted compiler messages are compared as well', async () => {
  const problems = async markdown => (await checkLesson('sample', markdown)).problems;
  assert.deepEqual(await problems('```ts emit\nconst a: number = 1;\n```\n```js\nconst a = 1;\n```'), []);
  assert.match((await problems('```ts emit\nconst a: number = 1;\n```\n```js\nconst a: number = 1;\n```'))[0], /ts emit/);
  assert.deepEqual(await problems('```ts errors\nconst a: number = "x";\n```\n```text\nстрока 1: TS2322: Type \'string\' is not assignable to type \'number\'.\n```'), []);
  assert.match((await problems('```ts errors\nconst a: number = 1;\n```\n```text\nстрока 1: TS2322\n```'))[0], /сообщения компилятора/);
});

test('examples in lessons do what the text says', { concurrency: 3 }, async t => {
  const files = (await readdir(join(root, 'content/lessons'))).filter(file => file.endsWith('.md') && (!process.env.LESSON || file === `${process.env.LESSON}.md` || file.startsWith(`${process.env.LESSON}-`)));
  await Promise.all(files.map(file => t.test(file, async () => {
    const { problems } = await checkLesson(file.slice(0, -3), await readFile(join(root, 'content/lessons', file), 'utf8'));
    assert.equal(problems.length, 0, problems.join('\n\n'));
  })));
});
