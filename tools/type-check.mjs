import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { hints } from './solution-loader.mjs';

const loadCompiler = async () => (await import('typescript')).default;

/** Compiles files where some of them exist only in memory: a contract, or a changed copy of the learner's file. */
function diagnose(ts, files, virtual, lib, changed = {}) {
  const options = { strict: true, noEmit: true, skipLibCheck: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, allowImportingTsExtensions: true, experimentalDecorators: true, types: [], ...(lib ? { lib } : {}), ...changed };
  const host = ts.createCompilerHost(options), original = host.getSourceFile;
  host.getSourceFile = (file, language, ...rest) => virtual.has(file) ? ts.createSourceFile(file, virtual.get(file), language, true) : original.call(host, file, language, ...rest);
  const own = [], contract = [];
  for (const error of ts.getPreEmitDiagnostics(ts.createProgram(files, options, host))) (error.file && virtual.has(error.file.fileName) ? contract : own).push(error);
  const short = line => line.trim().length > 110 ? `${line.trim().slice(0, 110)}…` : line.trim();
  return [...new Set([...own, ...contract].map(error => {
    const text = `TS${error.code}: ${ts.flattenDiagnosticMessageText(error.messageText, '\n')}${hints[`TS${error.code}`] ? `\n    ${hints[`TS${error.code}`]}` : ''}`;
    if (!error.file || error.start === undefined) return text;
    const { line } = error.file.getLineAndCharacterOfPosition(error.start), lines = error.file.text.split('\n');
    if (!virtual.has(error.file.fileName)) return `${basename(error.file.fileName)}:${line + 1}: ${text}`;
    // TS2578 is an unused «@ts-expect-error»: the type is too loose. The comment says what it should have rejected.
    if (error.code === 2578) return `проверка типов: компилятор пропустил ошибочную строку «${short(lines[line + 1] ?? '')}». ${lines[line].replace(/.*@ts-expect-error:?/, '').trim()} (Unused '@ts-expect-error' directive)`;
    return `проверка типов, «${short(lines[line])}»: ${text}`;
  }))];
}
const slashes = path => path.replaceAll('\\', '/');

/**
 * Compiles the learner's file together with a separate consumer that states the type contract.
 * `change` edits the learner's text in memory first: derived types must follow a changed model.
 */
export async function assertTypes(context, contract, lib, change) {
  assert.ok(context?.solutionFile, 'Проверке типов нужен путь solution.ts.');
  const fixture = slashes(join(dirname(context.solutionFile), '.assessment-types.ts'));
  const virtual = new Map([[fixture, contract.replaceAll('./solution.ts', `./${basename(context.solutionFile)}`)]]);
  if (change) virtual.set(slashes(context.solutionFile), change(await readFile(context.solutionFile, 'utf8')));
  const errors = diagnose(await loadCompiler(), [context.solutionFile, fixture], virtual, lib);
  if (errors.length) throw new Error(`Типы не сходятся, ошибок: ${errors.length}.\n${errors.slice(0, 6).join('\n')}${errors.length > 6 ? '\n…остальные появятся после исправления первых.' : ''}`);
}

/**
 * The same for an exercise of the preview application, where imports have no extension. `change` is { file, edit }:
 * a type derived from a value must follow the changed value.
 */
export async function assertUiTypes(context, contract, change) {
  const ts = await loadCompiler(), folder = dirname(context.solutionFile), fixture = slashes(join(folder, '.assessment-types.ts')), virtual = new Map([[fixture, contract]]);
  if (change) virtual.set(slashes(join(folder, change.file)), change.edit(await readFile(join(folder, change.file), 'utf8')));
  const errors = diagnose(ts, [fixture], virtual, undefined, { module: ts.ModuleKind.ES2022, moduleResolution: ts.ModuleResolutionKind.Bundler, allowImportingTsExtensions: false });
  if (errors.length) throw new Error(`Типы не сходятся, ошибок: ${errors.length}.\n${errors.slice(0, 6).join('\n')}${errors.length > 6 ? '\n…остальные появятся после исправления первых.' : ''}`);
}

/**
 * Adds a variant to a union type of the learner and compiles again. A model that lists its variants everywhere
 * must stop compiling; silence means that a new variant would be forgotten. `users` are files that import the model.
 */
export async function assertUnionGuarded(context, alias, variant, message, { model = basename(context.solutionFile), users = [] } = {}) {
  const ts = await loadCompiler(), folder = dirname(context.solutionFile), file = slashes(join(folder, model)), source = await readFile(file, 'utf8');
  const declaration = ts.createSourceFile(file, source, ts.ScriptTarget.ES2022, true).statements.find(item => ts.isTypeAliasDeclaration(item) && item.name.text === alias);
  assert.ok(declaration, `Не найден тип ${alias}: опишите его как type ${alias} = … | ….`);
  const changed = `${source.slice(0, declaration.type.end)} | ${variant}${source.slice(declaration.type.end)}`;
  const errors = text => diagnose(ts, [file, ...users.map(name => join(folder, name))], new Map([[file, text]])).length;
  if (errors(changed) <= errors(source)) throw new Error(message);
}

/** Finds the ways to silence the compiler: `any`, assertions, `!` and suppressing comments. */
export async function assertHonestTypes(context, files = [basename(context.solutionFile)]) {
  const ts = await loadCompiler(), found = [];
  for (const name of files) {
    const text = await readFile(join(dirname(context.solutionFile), name), 'utf8'), source = ts.createSourceFile(name, text, ts.ScriptTarget.ES2022, true);
    const report = (position, what) => found.push(`${name}:${source.getLineAndCharacterOfPosition(position).line + 1} — ${what}`);
    const visit = node => {
      if (node.kind === ts.SyntaxKind.AnyKeyword) report(node.getStart(), 'any отключает проверку. Назовите тип, а для неизвестного входа возьмите unknown.');
      if ((ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) && node.type.getText() !== 'const') report(node.getStart(), `«as ${node.type.getText()}» ничего не проверяет. Нужна проверка, после которой тип станет ясен сам.`);
      if (ts.isNonNullExpression(node)) report(node.getStart(), '«!» только скрывает возможное отсутствие. Обработайте его явно.');
      ts.forEachChild(node, visit);
    };
    visit(source);
    for (const match of text.matchAll(/@ts-(?:ignore|expect-error|nocheck)/g)) report(match.index, `${match[0]} прячет ошибку вместо исправления.`);
  }
  if (found.length) throw new Error(`Компилятор заставили молчать:\n${found.join('\n')}`);
}

/** Compiles the learner's folder with the learner's own tsconfig.json, after checking that the promised options are on. */
export async function assertProject(context, required) {
  const ts = await loadCompiler(), folder = dirname(context.solutionFile), { config, error } = ts.readConfigFile(join(folder, 'tsconfig.json'), ts.sys.readFile);
  if (error) throw new Error(`tsconfig.json не читается: ${ts.flattenDiagnosticMessageText(error.messageText, ' ')}`);
  const { options, fileNames } = ts.parseJsonConfigFileContent(config, ts.sys, folder);
  const missing = required.filter(name => options[name] !== true);
  if (missing.length) throw new Error(`В tsconfig.json не включено: ${missing.join(', ')}.`);
  const errors = ts.getPreEmitDiagnostics(ts.createProgram(fileNames, { ...options, noEmit: true })).map(item => {
    const place = item.file && item.start !== undefined ? `${basename(item.file.fileName)}:${item.file.getLineAndCharacterOfPosition(item.start).line + 1}: ` : '';
    return `${place}TS${item.code}: ${ts.flattenDiagnosticMessageText(item.messageText, '\n')}`;
  });
  if (errors.length) throw new Error(`Строгий проект не компилируется, ошибок: ${errors.length}.\n${errors.slice(0, 6).join('\n')}`);
}
