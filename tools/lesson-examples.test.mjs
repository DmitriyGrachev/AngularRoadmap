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
  } finally { await rm(folder, { recursive: true, force: true, maxRetries: 5 }); }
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

test('Angular examples are compiled with their templates and rendered', async () => {
  const component = (template, fields = '') => ['```ts ng KIND', "import { Component, signal } from '@angular/core';", '@Component({ selector: "x-demo", template: `' + template + '` })', `export class Demo { n = signal(1); ${fields} }`, '```'].join('\n');
  const problems = async markdown => (await checkLesson('sample', markdown)).problems;
  assert.deepEqual(await problems(`${component('<b>{{ n() }}</b>').replace(' KIND', '')}\n${component('<b>{{ m }}</b> <!-- ошибка -->').replace(' KIND', '')}`), []);
  assert.match((await problems(component('<b>{{ m }}</b>').replace(' KIND', '')))[0], /Property 'm' does not exist/);
  assert.deepEqual(await problems(`${component('<b>{{ m }}</b>').replace('KIND', 'errors')}\n\`\`\`text\nстрока 2: TS2339: Property 'm' does not exist on type 'Demo'.\n\`\`\``), []);
  const button = component('<button (click)="n.set(n() + 1)">+</button>\n@if (n() > 1) { <b>{{ n() }}</b> }');
  assert.deepEqual(await problems(`${button.replace('KIND', 'render click=button')}\n\`\`\`html\n<button>+</button>\n<b>2</b>\n\`\`\``), []);
  assert.match((await problems(`${button.replace('KIND', 'render')}\n\`\`\`html\n<button>+</button><b>2</b>\n\`\`\``))[0], /отрисовано не то[^]*<button>\+<\/button>$/);
  const printing = component('<button (click)="n.set(2)">+</button>', "constructor() { console.log('создан', this.n()); }").replace('KIND', 'render');
  assert.deepEqual(await problems(`${printing}\n\`\`\`text\nсоздан 1\n\`\`\``), []);
  assert.match((await problems(`${printing}\n\`\`\`text\nсоздан 2\n\`\`\``))[0], /вывод отличается[^]*создан 1$/);
});

test('examples in lessons do what the text says', { concurrency: 3 }, async t => {
  const files = (await readdir(join(root, 'content/lessons'))).filter(file => file.endsWith('.md') && (!process.env.LESSON || file === `${process.env.LESSON}.md` || file.startsWith(`${process.env.LESSON}-`)));
  await Promise.all(files.map(file => t.test(file, async () => {
    const { problems } = await checkLesson(file.slice(0, -3), await readFile(join(root, 'content/lessons', file), 'utf8'));
    assert.equal(problems.length, 0, problems.join('\n\n'));
  })));
});
