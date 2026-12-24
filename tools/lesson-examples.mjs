import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const root = resolve(import.meta.dirname, '..');
const normal = value => value.replace(/\r/g, '').split('\n').map(line => line.trimEnd()).join('\n').trim();

/** Splits a lesson into fenced blocks: info string, code and the line where it starts. */
export function fences(markdown) {
  const blocks = [], lines = markdown.replace(/\r/g, '').split('\n');
  for (let index = 0; index < lines.length; index++) {
    const open = /^(\s*)```(.*)$/.exec(lines[index]);
    if (!open) continue;
    const start = index + 1, code = [];
    while (++index < lines.length && !/^\s*```\s*$/.test(lines[index])) code.push(lines[index].slice(open[1].length));
    blocks.push({ info: open[2].trim(), code: code.join('\n'), line: start });
  }
  return blocks;
}

async function runJavaScript(code, folder, index) {
  const file = join(folder, `example-${index}.mjs`);
  await writeFile(file, code);
  try { return (await promisify(execFile)(process.execPath, ['--disable-warning=ExperimentalWarning', file], { cwd: root, timeout: 15000 })).stdout; }
  catch (error) { return `${error.stdout ?? ''}\n${error.stderr ?? error.message}`; }
}

/** Lines marked «// ошибка» must be rejected by the compiler, and only they. */
export async function checkTypeScript(code, folder, index) {
  const ts = (await import('typescript')).default;
  const file = join(folder, `example-${index}.ts`);
  await writeFile(file, /^\s*(import|export)\b/m.test(code) ? code : `${code}\nexport {};\n`);
  const program = ts.createProgram([file], { strict: true, noEmit: true, skipLibCheck: true, experimentalDecorators: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, lib: ['lib.es2024.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [] });
  const found = new Map();
  for (const item of ts.getPreEmitDiagnostics(program)) {
    const line = item.file && item.start !== undefined ? item.file.getLineAndCharacterOfPosition(item.start).line + 1 : 0;
    found.set(line, ts.flattenDiagnosticMessageText(item.messageText, ' '));
  }
  const expected = new Set(code.split('\n').flatMap((line, position) => line.includes('// ошибка') ? [position + 1] : []));
  return [
    ...[...found].filter(([line]) => !expected.has(line)).map(([line, message]) => `строка примера ${line}: ${message}`),
    ...[...expected].filter(line => !found.has(line)).map(line => `строка примера ${line}: обещана ошибка компиляции, но её нет`),
  ];
}

/** A quoted fragment must match the real file; a line with «…» skips part of it. */
export function findExcerpt(code, source) {
  const lines = normal(source).split('\n').map(line => line.trim()).filter(Boolean);
  let position = 0;
  for (const part of code.split(/^\s*(?:\/\/|\/\*|<!--|#)?\s*…\s*(?:\*\/|-->)?\s*$/m)) {
    const wanted = part.split('\n').map(line => line.trim()).filter(Boolean);
    if (!wanted.length) continue;
    const at = lines.findIndex((_, index) => index >= position && wanted.every((line, offset) => lines[index + offset] === line));
    if (at < 0) { const missing = wanted.find(line => !lines.includes(line)); return `фрагмента нет в файле${missing ? `; первая отличающаяся строка: ${missing}` : ', либо нарушен порядок'}`; }
    position = at + wanted.length;
  }
  return '';
}

export async function checkLesson(id, markdown) {
  const blocks = fences(markdown), problems = [], report = (block, message) => problems.push(`${id}.md:${block.line} — ${message}`);
  const folder = await mkdtemp(join(root, '.cache/examples-'));
  let checked = 0;
  try {
    await Promise.all(blocks.map(async (block, index) => {
      const file = /\bfile=(\S+)/.exec(block.info)?.[1];
      if (/^js run\b/.test(block.info)) {
        const output = blocks[index + 1]; checked++;
        if (!/^text\b/.test(output?.info ?? '')) { report(block, 'после js run нужен блок text с выводом'); return; }
        const actual = normal(await runJavaScript(block.code, folder, index));
        if (actual !== normal(output.code)) report(block, `вывод отличается.\nВ уроке:\n${normal(output.code)}\nНа самом деле:\n${actual}`);
      } else if (/^powershell\b/.test(block.info) && /^node practice\/\S+\.m?js$/.test(block.code.trim()) && /^text\b/.test(blocks[index + 1]?.info ?? '')) {
        checked++;
        const script = block.code.trim().slice('node '.length);
        const actual = normal(await promisify(execFile)(process.execPath, ['--disable-warning=ExperimentalWarning', script], { cwd: root, timeout: 15000 }).then(result => result.stdout, error => `${error.stdout ?? ''}\n${error.stderr ?? error.message}`));
        if (actual !== normal(blocks[index + 1].code)) report(block, `вывод ${script} отличается.\nНа самом деле:\n${actual}`);
      } else if (/^scss run\b/.test(block.info)) {
        const output = blocks[index + 1]; checked++;
        if (!/^css\b/.test(output?.info ?? '')) { report(block, 'после scss run нужен блок css с результатом'); return; }
        const actual = normal((await import('sass')).compileString(block.code).css);
        if (actual !== normal(output.code)) report(block, `результат компиляции отличается.\nНа самом деле:\n${actual}`);
      } else if (/^ts check\b/.test(block.info)) {
        checked++; for (const problem of await checkTypeScript(block.code, folder, index)) report(block, problem);
      } else if (file) {
        checked++;
        const source = await readFile(join(root, file), 'utf8').catch(() => undefined);
        const problem = source === undefined ? `нет файла ${file}` : findExcerpt(block.code, source);
        if (problem) report(block, problem);
      }
    }));
  } finally { await rm(folder, { recursive: true, force: true }); }
  return { problems, checked };
}
