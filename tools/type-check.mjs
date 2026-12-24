import assert from 'node:assert/strict';
import { basename, dirname, join } from 'node:path';

const plain = (ts, error) => ts.flattenDiagnosticMessageText(error.messageText, '\n');

/** Compiles the learner's file together with a separate consumer that states the type contract. */
export async function assertTypes(context, contract, lib) {
  assert.ok(context?.solutionFile, 'Проверке типов нужен путь solution.ts.');
  const ts = (await import('typescript')).default;
  const fixture = join(dirname(context.solutionFile), '.assessment-types.ts').replaceAll('\\', '/');
  contract = contract.replaceAll('./solution.ts', `./${basename(context.solutionFile)}`);
  const options = { strict: true, noEmit: true, skipLibCheck: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, allowImportingTsExtensions: true, types: [], ...(lib ? { lib } : {}) };
  const host = ts.createCompilerHost(options), original = host.getSourceFile;
  host.getSourceFile = (file, language, ...rest) => file === fixture ? ts.createSourceFile(file, contract, language, true) : original.call(host, file, language, ...rest);
  const program = ts.createProgram([context.solutionFile, fixture], options, host);
  const errors = ts.getPreEmitDiagnostics(program);
  assert.equal(errors.length, 0, errors.map(error => {
    if (!error.file || error.start === undefined) return plain(ts, error);
    const { line } = error.file.getLineAndCharacterOfPosition(error.start);
    const place = error.file.fileName === fixture ? `проверка типов, «${error.file.text.split('\n')[line].trim()}»` : `${basename(error.file.fileName)}:${line + 1}`;
    return `${place}: ${plain(ts, error)}`;
  }).join('\n'));
}
