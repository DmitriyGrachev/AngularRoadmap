import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lessonBlocks } from '../apps/learning-site/src/app/lesson-blocks.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const at = 'http://127.0.0.1:4300/content/lessons/w1-01.md';
const code = markdown => lessonBlocks(markdown, at).blocks.filter(block => block.kind === 'code');
const fence = (info, text) => `\`\`\`${info}\n${text}\n\`\`\`\n`;

test('code is told apart from what it prints', () => {
  const [source, output] = code(fence('ts run', 'console.log(1);') + fence('text', '1'));
  assert.deepEqual([source.title, source.answer, output.title, output.answer], ['TypeScript', false, 'Вывод', true]);
  const titles = pairs => pairs.map(([above, below]) => code(fence(above, 'a') + fence(below, 'b'))[1].title);
  assert.deepEqual(titles([['ts ng render click=.x', 'html'], ['ts ng render', 'text'], ['ts ng errors', 'text'], ['ts errors', 'text'], ['ts emit', 'js'], ['scss run', 'css'], ['powershell', 'text']]),
    ['Разметка на странице', 'Текст на странице', 'Ответ компилятора', 'Ответ компилятора', 'Получится JavaScript', 'Получится CSS', 'Ответ в терминале']);
  assert.deepEqual(titles([['powershell', 'powershell'], ['java', 'json']]), ['Терминал', 'JSON']);
  assert.equal(code(`${fence('ts run', 'a')}\nСхема:\n\n${fence('text', 'b')}`)[1].title, '');
});

test('a fragment of a file names the file, markup stays text', () => {
  const [file] = code(fence('html file=practice/ui/w7-01-ex1/card.html', '<b title="x">a & b</b>'));
  assert.equal(file.title, 'practice/ui/w7-01-ex1/card.html');
  assert.equal(file.source, '<b title="x">a & b</b>');
  assert.ok(!file.html.includes('<b')); assert.ok(file.html.includes('hljs-'));
  assert.equal(code(fence('text', '<i>'))[0].html, '&lt;i&gt;');
});

test('a template inside a component is coloured as HTML and the class after it as TypeScript', () => {
  const [block] = code(fence('ts ng', "@Component({\n  selector: 'a-b',\n  template: `<p class=\"x\">{{ total() }}</p>`,\n  styles: `.x { color: red; }`,\n})\nexport class Total {}"));
  assert.match(block.html, /<span class="hljs-tag">&lt;<span class="hljs-name">p<\/span> <span class="hljs-attr">class<\/span>/);
  assert.match(block.html, /<span class="hljs-selector-class">\.x<\/span>/);
  assert.match(block.html, /<span class="hljs-keyword">export<\/span> <span class="hljs-keyword">class<\/span>/);
  assert.equal(block.html.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&'), block.source);
});

test('headings are numbered across code blocks and images follow the lesson file', () => {
  const { blocks, headings } = lessonBlocks(`# Урок\n\n## Один \`map\`\n\n${fence('js', 'a')}\n### Два\n\n![схема](../assets/a.svg)\n`, at);
  assert.deepEqual(headings, [{ index: 0, text: 'Один map', depth: 2 }, { index: 1, text: 'Два', depth: 3 }]);
  assert.deepEqual(blocks.map(block => block.kind), ['prose', 'code', 'prose']);
  assert.match(blocks[2].html, /src="http:\/\/127\.0\.0\.1:4300\/content\/assets\/a\.svg"/);
  assert.ok(!blocks[0].html.includes('Урок'));
});

test('every lesson is divided without loss', async () => {
  for (const file of await readdir(join(root, 'content/lessons'))) {
    const source = await readFile(join(root, 'content/lessons', file), 'utf8'), { blocks } = lessonBlocks(source, at);
    const fences = [...source.replaceAll('\r\n', '\n').matchAll(/^```[^\n]*\n([\s\S]*?)\n?```$/gm)].map(([, text]) => text);
    assert.deepEqual(blocks.filter(block => block.kind === 'code').map(block => block.source), fences, file);
    for (const block of blocks) if (block.kind === 'prose') for (const tag of ['details', 'table', 'ul', 'ol', 'div']) {
      assert.equal(block.html.split(`<${tag}`).length, block.html.split(`</${tag}>`).length, `${file}: <${tag}> открыт в одном куске, закрыт в другом`);
    }
    for (const block of blocks) if (block.kind === 'code' && !block.answer) assert.ok(block.title, `${file}: у блока кода нет подписи: ${block.source.slice(0, 60)}`);
  }
});
