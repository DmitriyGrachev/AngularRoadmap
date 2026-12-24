import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const hints = {
  NG8001: 'Angular не знает такой элемент. Проверьте selector и добавьте компонент в imports.',
  NG8002: 'У элемента нет такого входа или свойства. Проверьте имя и imports.',
  NG8004: 'Pipe не найден. Добавьте его в imports компонента.',
  NG8008: 'Не передан обязательный вход (input.required).',
  NG5002: 'Ошибка разметки шаблона: проверьте закрытие тегов, скобок и блоков @if/@for.',
  TS2304: 'Имя не найдено. Возможно, не хватает import.',
  TS2305: 'Модуль не экспортирует такое имя.',
  TS2307: 'Файл или пакет не найден. Проверьте путь импорта.',
  TS2322: 'Тип значения не подходит к месту, куда его записывают.',
  TS2339: 'У этого типа нет такого поля.',
  TS2345: 'Тип аргумента не подходит к параметру.',
  TS2531: 'Значение может быть null: сначала проверьте его.',
  TS2532: 'Значение может быть undefined: сначала проверьте его.',
  TS2551: 'У этого типа нет такого поля, но есть похожее: проверьте опечатку.',
  TS18047: 'Значение может быть null: сначала проверьте его.',
  TS18048: 'Значение может быть undefined: сначала проверьте его.',
};

export class SolutionError extends Error {}

/** Compiles one standalone Angular solution the way the CLI does, including template type checking. */
export async function compileSolution(solutionFile, outDir) {
  const [{ performCompilation }, { default: ts }] = await Promise.all([import('@angular/compiler-cli'), import('typescript')]);
  const rootDir = dirname(solutionFile);
  const options = {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022, moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [], strict: true, skipLibCheck: true,
    experimentalDecorators: true, useDefineForClassFields: false, isolatedModules: true, esModuleInterop: true,
    strictTemplates: true, strictInjectionParameters: true, strictInputAccessModifiers: true, compilationMode: 'full', rootDir, outDir,
  };
  const { diagnostics } = performCompilation({ rootNames: [solutionFile], options });
  const errors = diagnostics.filter(item => item.category === ts.DiagnosticCategory.Error);
  if (!errors.length) return join(outDir, basename(solutionFile).replace(/\.ts$/, '.js'));
  const described = errors.slice(0, 5).map(item => {
    const code = item.code < 0 ? `NG${String(item.code).replace(/^-99/, '')}` : `TS${item.code}`;
    const position = item.file && item.start !== undefined ? item.file.getLineAndCharacterOfPosition(item.start) : undefined;
    const place = position ? `${relative(rootDir, item.file.fileName).replaceAll('\\', '/')}:${position.line + 1}:${position.character + 1}` : basename(solutionFile);
    const hint = hints[code];
    return `${place} — ${code}: ${ts.flattenDiagnosticMessageText(item.messageText, '\n').split('\n')[0]}${hint ? `\n    ${hint}` : ''}`;
  });
  throw new SolutionError(`Решение не компилируется.\n${described.join('\n')}${errors.length > 5 ? `\n…и ещё ошибок: ${errors.length - 5}` : ''}`);
}

/** Gives browser modules a document inside Node. Each worker process handles one solution. */
export async function installBrowser(url = 'http://localhost/', html = '<!doctype html><html lang="ru"><body></body></html>') {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(html, { url, pretendToBeVisual: true });
  const own = ['window', 'document', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent'];
  const constructors = Object.getOwnPropertyNames(dom.window).filter(name => /^(HTML|SVG|DOM|CSS)?[A-Z]\w*$/.test(name) && !(name in globalThis));
  for (const name of [...own, ...constructors]) Object.defineProperty(globalThis, name, { value: name === 'window' ? dom.window : dom.window[name], configurable: true, writable: true });
  return dom;
}

/** Compiles TypeScript that Node cannot run as is: decorators, parameter properties, Angular templates. */
async function importCompiled(solutionFile, prepare) {
  const outDir = join(projectRoot, '.cache/solutions', randomUUID());
  await mkdir(outDir, { recursive: true });
  try {
    const compiled = await compileSolution(resolve(solutionFile), outDir);
    await writeFile(join(outDir, 'package.json'), '{"type":"module"}');
    // The compiler keeps extensionless relative imports: a bundler resolves them, Node does not.
    registerHooks({ resolve: (specifier, context, next) => /^\.{1,2}\//.test(specifier) && !/\.\w+$/.test(specifier) && context.parentURL?.includes('/.cache/solutions/') ? next(`${specifier}.js`, context) : next(specifier, context) });
    await prepare?.();
    return await import(pathToFileURL(compiled).href);
  } finally { await rm(outDir, { recursive: true, force: true }); }
}

async function prepareAngular() {
  await installBrowser();
  await import('@angular/compiler');
  await import('@angular/localize/init');
  const [{ TestBed }, { BrowserTestingModule, platformBrowserTesting }] = await Promise.all([import('@angular/core/testing'), import('@angular/platform-browser/testing')]);
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting(), { errorOnUnknownElements: true, errorOnUnknownProperties: true });
}

/** Loads the learner's work in the way its exercise needs. */
export async function loadSolution(target, solutionFile) {
  switch (target.kind) {
    case 'component': return importCompiled(solutionFile, prepareAngular);
    case 'compiled': return importCompiled(solutionFile);
    case 'html': {
      const { JSDOM } = await import('jsdom');
      const source = await readFile(solutionFile, 'utf8');
      return { source, document: new JSDOM(source).window.document };
    }
    case 'project': return { directory: dirname(resolve(solutionFile)) };
    case 'dom': await installBrowser(); break;
    case 'module': break;
    default: await import('@angular/compiler');
  }
  return import(pathToFileURL(solutionFile).href);
}
