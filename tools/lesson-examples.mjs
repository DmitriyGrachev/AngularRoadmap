import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { compileExamples, plainHtml, renderExamples } from './lesson-angular.mjs';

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

async function runExample(code, folder, index, extension) {
  const file = join(folder, `example-${index}.${extension}`);
  await writeFile(file, code);
  try { return (await promisify(execFile)(process.execPath, ['--disable-warning=ExperimentalWarning', file], { cwd: root, timeout: 15000 })).stdout; }
  catch (error) { return `${error.stdout ?? ''}\n${error.stderr ?? error.message}`; }
}

/** Compiler messages of one example: line → { code, message }. */
async function compile(code, folder, index) {
  const ts = (await import('typescript')).default;
  const file = join(folder, `types-${index}.ts`);
  await writeFile(file, /^\s*(import|export)\b/m.test(code) ? code : `${code}\nexport {};\n`);
  const program = ts.createProgram([file], { strict: true, noEmit: true, skipLibCheck: true, experimentalDecorators: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, lib: ['lib.es2024.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [] });
  const found = new Map();
  for (const item of ts.getPreEmitDiagnostics(program)) {
    const line = item.file && item.start !== undefined ? item.file.getLineAndCharacterOfPosition(item.start).line + 1 : 0;
    found.set(line, { code: `TS${item.code}`, message: ts.flattenDiagnosticMessageText(item.messageText, '\n') });
  }
  return found;
}

/** What the compiler leaves of an example: types and modifiers disappear. */
async function emit(code) {
  const ts = (await import('typescript')).default;
  return ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, experimentalDecorators: true } }).outputText;
}

/** The learner builds a project into its dist folder first; the test builds the same sources into a temporary one. */
async function buildProject(project, folder) {
  const ts = (await import('typescript')).default, directory = join(root, project);
  const { options, fileNames } = ts.parseJsonConfigFileContent(ts.readConfigFile(join(directory, 'tsconfig.json'), ts.sys.readFile).config, ts.sys, directory);
  ts.createProgram(fileNames, { ...options, outDir: folder }).emit();
}

/** Lines marked «// ошибка» (or «<!-- ошибка -->» in a template) must be rejected by the compiler, and only they. */
export async function checkTypeScript(code, folder, index) { return compareErrors(code, await compile(code, folder, index)); }

function compareErrors(code, found) {
  const expected = new Set(code.split('\n').flatMap((line, position) => /(\/\/|<!--) ошибка/.test(line) ? [position + 1] : []));
  return [
    ...[...found].filter(([line]) => !expected.has(line)).map(([line, { message }]) => `строка примера ${line}: ${message}`),
    ...[...expected].filter(line => !found.has(line)).map(line => `строка примера ${line}: обещана ошибка компиляции, но её нет`),
  ];
}

/** Checks all Angular examples of one lesson. Returns the number of examples. */
async function checkAngular(blocks, folder, report) {
  const examples = blocks.flatMap((block, index) => /^ts ng\b/.test(block.info) ? [{ block, index, code: block.code, next: blocks[index + 1], kind: /^ts ng (errors|render)\b/.exec(block.info)?.[1] ?? 'check', clicks: [...block.info.matchAll(/\bclick=(\S+)/g)].map(match => match[1]), wait: Number(/\bwait=(\d+)/.exec(block.info)?.[1] ?? 0), url: /\burl=(\S+)/.exec(block.info)?.[1], server: ((found = /\bserver(?:=(\w+))?\b/.exec(block.info)) => found && (found[1] ?? true))() }] : []);
  const rendered = examples.filter(({ kind }) => kind === 'render'), others = examples.filter(({ kind }) => kind !== 'render');
  const { found, general } = await compileExamples(others, folder);
  for (const { message } of general) report(examples[0].block, message);
  for (const { block, index, code, kind, next } of others) {
    const errors = found.get(`ng-${index}.ts`);
    if (kind === 'errors') {
      const actual = errors.map(({ line, code: id, message }) => `строка ${line}: ${id}: ${message}`).join('\n');
      if (actual !== normal(next?.code ?? '')) report(block, `сообщения компилятора Angular отличаются.\nНа самом деле:\n${actual}`);
    } else for (const problem of compareErrors(code, new Map(errors.map(error => [error.line, error])))) report(block, problem);
  }
  const broken = (await compileExamples(rendered, folder)).found;
  const failed = rendered.filter(({ index }) => broken.get(`ng-${index}.ts`).length);
  for (const { block, index } of failed) for (const { line, message } of broken.get(`ng-${index}.ts`)) report(block, `строка примера ${line}: ${message}`);
  if (failed.length) return examples.length;
  const results = await renderExamples(rendered, folder);
  rendered.forEach(({ block, next }, position) => {
    const { html, printed } = results[position];
    if (/^text\b/.test(next?.info ?? '')) { if (normal(printed) !== normal(next.code)) report(block, `вывод отличается.\nНа самом деле:\n${normal(printed)}`); }
    else if (!/^html\b/.test(next?.info ?? '')) report(block, 'после ts ng render нужен блок html с результатом или text с выводом консоли');
    else if (html !== plainHtml(next.code)) report(block, `отрисовано не то, что в уроке.\nНа самом деле:\n${html}`);
  });
  return examples.length;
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
  await mkdir(join(root, '.cache'), { recursive: true });
  const folder = await mkdtemp(join(root, '.cache/examples-'));
  let checked = 0;
  try {
    checked += await checkAngular(blocks, folder, report);
    await Promise.all(blocks.map(async (block, index) => {
      const file = /\bfile=(\S+)/.exec(block.info)?.[1];
      const run = /^(js|ts) run\b/.exec(block.info)?.[1];
      if (run) {
        const output = blocks[index + 1]; checked++;
        if (!/^text\b/.test(output?.info ?? '')) { report(block, `после ${run} run нужен блок text с выводом`); return; }
        if (run === 'ts') for (const problem of await checkTypeScript(block.code, folder, index)) report(block, problem);
        const actual = normal(await runExample(block.code, folder, index, run === 'ts' ? 'ts' : 'mjs'));
        if (actual !== normal(output.code)) report(block, `вывод отличается.\nВ уроке:\n${normal(output.code)}\nНа самом деле:\n${actual}`);
      } else if (/^powershell\b/.test(block.info) && /^node practice\/\S+\.(?:m?js|ts)$/.test(block.code.trim()) && /^text\b/.test(blocks[index + 1]?.info ?? '')) {
        checked++;
        let script = block.code.trim().slice('node '.length);
        const built = /^(.+)\/dist\/(\S+)$/.exec(script);
        if (built) { const output = join(folder, `dist-${index}`); await buildProject(built[1], output); script = join(output, built[2]); }
        const actual = normal(await promisify(execFile)(process.execPath, ['--disable-warning=ExperimentalWarning', script], { cwd: root, timeout: 15000 }).then(result => result.stdout, error => `${error.stdout ?? ''}\n${error.stderr ?? error.message}`));
        if (actual !== normal(blocks[index + 1].code)) report(block, `вывод ${script} отличается.\nНа самом деле:\n${actual}`);
      } else if (/^scss run\b/.test(block.info)) {
        const output = blocks[index + 1]; checked++;
        if (!/^css\b/.test(output?.info ?? '')) { report(block, 'после scss run нужен блок css с результатом'); return; }
        const actual = normal((await import('sass')).compileString(block.code, { loadPaths: [join(root, 'node_modules')], logger: { warn() {}, debug() {} } }).css);
        if (actual !== normal(output.code)) report(block, `результат компиляции отличается.\nНа самом деле:\n${actual}`);
      } else if (/^ts emit\b/.test(block.info)) {
        const output = blocks[index + 1], actual = normal(await emit(block.code)); checked++;
        if (!/^js\b/.test(output?.info ?? '') || actual !== normal(output.code)) report(block, `после ts emit нужен блок js с результатом компиляции.\nНа самом деле:\n${actual}`);
      } else if (/^ts errors\b/.test(block.info)) {
        const output = blocks[index + 1]; checked++;
        const actual = [...await compile(block.code, folder, index)].map(([line, { code, message }]) => `строка ${line}: ${code}: ${message.split('\n')[0]}`).join('\n');
        if (actual !== normal(output?.code ?? '')) report(block, `сообщения компилятора отличаются.\nНа самом деле:\n${actual}`);
      } else if (/^ts check\b/.test(block.info)) {
        checked++; for (const problem of await checkTypeScript(block.code, folder, index)) report(block, problem);
      } else if (file) {
        checked++;
        const source = await readFile(join(root, file), 'utf8').catch(() => undefined);
        const problem = source === undefined ? `нет файла ${file}` : findExcerpt(block.code, source);
        if (problem) report(block, problem);
      }
    }));
  } finally { await rm(folder, { recursive: true, force: true, maxRetries: 5 }); }
  return { problems, checked };
}
