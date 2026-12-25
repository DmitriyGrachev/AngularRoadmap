import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** What the frequent compiler codes mean, in the learner's language. */
export const hints = {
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
  TS2341: 'Поле закрыто (private): читать и менять его может только сам класс.',
  TS2345: 'Тип аргумента не подходит к параметру.',
  TS2353: 'У типа нет такого поля: опечатка или поле забыли описать.',
  TS2362: 'Вычитать можно только числа. Дату сначала превратите в число.',
  TS2363: 'Вычитать можно только числа. Дату сначала превратите в число.',
  TS2366: 'Не для всех вариантов есть return: какой-то вариант не обработан.',
  TS2540: 'Поле только для чтения: создайте новое значение вместо изменения.',
  TS2554: 'Число аргументов не совпадает с числом параметров.',
  TS2564: 'Полю нужно начальное значение: сразу, через inject() или как вход компонента.',
  TS2693: 'Интерфейс существует только до компиляции. Для DI нужен класс или InjectionToken.',
  TS2739: 'Не хватает обязательных полей.',
  TS2741: 'Не хватает обязательного поля.',
  TS2820: 'Такого варианта нет, но есть похожий: проверьте опечатку.',
  TS4114: 'Метод родителя переопределён: добавьте слово override.',
  TS7006: 'Параметру нужен тип: из тела функции компилятор его не угадает.',
  TS7031: 'Параметру нужен тип: из тела функции компилятор его не угадает.',
  TS7053: 'По такому ключу нельзя обратиться: тип объекта его не знает.',
  TS18046: 'Тип значения неизвестен: сначала проверьте его.',
  TS2531: 'Значение может быть null: сначала проверьте его.',
  TS2532: 'Значение может быть undefined: сначала проверьте его.',
  TS2550: 'Метод новее, чем разрешает проект (ES2022). Вместо toSorted — [...list].sort(…), вместо Object.groupBy — Map.',
  TS2551: 'У этого типа нет такого поля, но есть похожее: проверьте опечатку.',
  TS18047: 'Значение может быть null: сначала проверьте его.',
  TS18048: 'Значение может быть undefined: сначала проверьте его.',
};

export class SolutionError extends Error {}

/** Runs the Angular compiler with the options of the course and returns errors in a readable form. */
export async function compileAngular(rootNames, { rootDir, outDir, ...changed }) {
  const [{ createCompilerHost, performCompilation }, { default: ts }, sass] = await Promise.all([import('@angular/compiler-cli'), import('typescript'), import('sass')]);
  const options = {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022, moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [], strict: true, skipLibCheck: true,
    experimentalDecorators: true, useDefineForClassFields: false, isolatedModules: true, esModuleInterop: true,
    strictTemplates: true, strictInjectionParameters: true, strictInputAccessModifiers: true, compilationMode: 'full', rootDir, outDir, ...changed,
  };
  const host = createCompilerHost({ options });
  host.readResource = path => path.endsWith('.scss') ? sass.compile(path).css : readFileSync(path, 'utf8');
  const { diagnostics } = performCompilation({ rootNames, options, host });
  return diagnostics.filter(item => item.category === ts.DiagnosticCategory.Error).map(item => {
    const position = item.file && item.start !== undefined ? item.file.getLineAndCharacterOfPosition(item.start) : undefined;
    return {
      code: item.code < 0 ? `NG${String(item.code).replace(/^-99/, '')}` : `TS${item.code}`,
      message: ts.flattenDiagnosticMessageText(item.messageText, '\n').split('\n')[0],
      ...(position ? { file: relative(rootDir, item.file.fileName).replaceAll('\\', '/'), line: position.line + 1, column: position.character + 1 } : {}),
    };
  });
}

/** Compiles the files of one solution the way the CLI does, including template type checking. Returns the compiled files in the same order. */
export async function compileSolution(rootDir, files, outDir, { describe = file => file } = {}) {
  const errors = await compileAngular(files.map(file => join(rootDir, file)), { rootDir, outDir });
  if (!errors.length) return files.map(file => join(outDir, file.replace(/\.ts$/, '.js')));
  const described = errors.filter((error, index) => errors.findIndex(other => describe(other.file ?? '') === describe(error.file ?? '') && other.line === error.line && other.code === error.code) === index).slice(0, 5).map(({ code, message, file, line, column }) =>
    `${file ? `${describe(file)}:${line}:${column}` : basename(files[0])} — ${code}: ${message}${hints[code] ? `\n    ${hints[code]}` : ''}`);
  throw new SolutionError(`Решение не компилируется.\n${described.join('\n')}${errors.length > 5 ? `\n…и ещё ошибок: ${errors.length - 5}` : ''}`);
}

/** Gives browser modules a document inside Node. Each worker process handles one solution. */
export async function installBrowser(url = 'http://localhost/', html = '<!doctype html><html lang="ru"><body></body></html>') {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM(html, { url, pretendToBeVisual: true });
  const own = ['window', 'document', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'FormData'];
  const constructors = Object.getOwnPropertyNames(dom.window).filter(name => /^(HTML|SVG|DOM|CSS)?[A-Z]\w*$/.test(name) && !(name in globalThis));
  for (const name of [...own, ...constructors]) Object.defineProperty(globalThis, name, { value: name === 'window' ? dom.window : dom.window[name], configurable: true, writable: true });
  return dom;
}

/**
 * A page exercise: index.html with its module script. Every open() is a new visit: a fresh document and storage,
 * and modules evaluated again. A script that throws is a finding for the check, not a broken tool.
 */
async function pageOpener(solutionFile) {
  const script = pathToFileURL(resolve(solutionFile)).href, folder = script.slice(0, script.lastIndexOf('/') + 1);
  const html = await readFile(join(dirname(resolve(solutionFile)), 'index.html'), 'utf8');
  registerHooks({
    resolve: (specifier, context, next) => {
      const found = next(specifier, context), visit = /\?visit=\d+$/.exec(context.parentURL ?? '');
      return visit && found.url.startsWith(folder) && !found.url.includes('?') ? { ...found, url: found.url + visit[0] } : found;
    },
  });
  let visits = 0;
  return {
    html,
    async open({ query = '', storage = {}, globals = {} } = {}) {
      const dom = await installBrowser(`http://127.0.0.1:4301/index.html${query}`, html), problems = [];
      dom.window.addEventListener('error', event => { event.preventDefault(); problems.push(event.error ?? new Error(event.message)); });
      for (const [key, value] of Object.entries(storage)) dom.window.localStorage.setItem(key, value);
      for (const [name, value] of Object.entries(globals)) { Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }); dom.window[name] = value; }
      try { await import(`${script}?visit=${++visits}`); } catch (error) { problems.push(error); }
      return { window: dom.window, document: dom.window.document, problems };
    },
  };
}

/** The compiler keeps extensionless relative imports: a bundler resolves them, Node does not. './views' is views.js or the entrance of a folder, views/index.js. */
export const resolveCompiled = () => registerHooks({
  resolve: (specifier, context, next) => {
    if (!/^\.{1,2}(\/|$)/.test(specifier) || /\.(js|json)$/.test(specifier) || !context.parentURL?.includes('/.cache/')) return next(specifier, context);
    const entrance = `${specifier}/index.js`;
    return next(existsSync(new URL(entrance, context.parentURL)) ? entrance : `${specifier}.js`, context);
  },
});

/** Compiled files of one check process. They are needed until its very end: a route may load its part later through import(). */
export const compiledDirectory = pid => join(projectRoot, '.cache/solutions', String(pid));

/** Compiles TypeScript that Node cannot run as is: decorators, parameter properties, Angular templates. */
async function importCompiled(path, { kind, solutionFile = basename(path), editablePaths = [], library = [], optional = [] }, prepare) {
  const outDir = compiledDirectory(process.pid);
  await mkdir(outDir, { recursive: true });
  // The exercise folder: the main file may lie deeper, as in an Angular project with src/app.
  const folder = resolve(dirname(path), ...solutionFile.split('/').slice(1).map(() => '..'));
  // Every component file of the learner is loaded, even one that the main file does not import yet.
  const files = kind === 'component' ? editablePaths.filter(file => /(?<!\.spec)\.ts$/.test(file)) : [];
  const present = file => !optional.includes(file) || existsSync(join(folder, file));
  const sources = [...new Set([solutionFile, ...files, ...library, ...optional.filter(file => file.endsWith('.ts'))])].filter(present);
  const compiled = await compileSolution(folder, sources, outDir);
  await writeFile(join(outDir, 'package.json'), '{"type":"module"}');
  resolveCompiled();
  await prepare?.();
  const modules = [];
  // main.ts starts the application as soon as it is imported: compiling it is enough.
  for (const [index, file] of compiled.entries()) if (!/(^|\/)main\.ts$/.test(sources[index])) modules.push(await import(pathToFileURL(file).href));
  return Object.assign({}, ...modules.toReversed());
}

/** jsdom, the template compiler and TestBed: everything a compiled component needs to be rendered in Node. */
export async function prepareAngular({ zone = false } = {}) {
  await installBrowser();
  // zone.js patches the EventTarget it finds: here it has to be the one of the page.
  if (zone) { globalThis.EventTarget = window.EventTarget; await import('zone.js'); }
  // jsdom draws nothing, so it has no modal windows either: the attribute, the focus and its return are what a check can see.
  if (!window.HTMLDialogElement.prototype.showModal) Object.assign(window.HTMLDialogElement.prototype, {
    showModal() { if (this.open) return; this.before = document.activeElement; this.open = true; (this.querySelector('[autofocus]') ?? this.querySelector('button, input, a[href]') ?? this).focus(); },
    close(value) { if (!this.open) return; this.open = false; if (value !== undefined) this.returnValue = value; this.before?.focus?.(); this.dispatchEvent(new window.Event('close')); },
  });
  // jsdom has no layout, so nothing ever changes its size; a check may install its own observer.
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  await import('@angular/compiler');
  await import('@angular/localize/init');
  const [{ TestBed }, { BrowserTestingModule, platformBrowserTesting }] = await Promise.all([import('@angular/core/testing'), import('@angular/platform-browser/testing')]);
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting(), { errorOnUnknownElements: true, errorOnUnknownProperties: true });
}

/** Loads the learner's work in the way its exercise needs. */
export async function loadSolution(target, solutionFile) {
  switch (target.kind) {
    case 'component': return importCompiled(solutionFile, target, () => prepareAngular(target));
    case 'compiled': return importCompiled(solutionFile, target);
    case 'html': {
      const { JSDOM } = await import('jsdom');
      const source = await readFile(solutionFile, 'utf8');
      return { source, document: new JSDOM(source).window.document };
    }
    case 'page': return pageOpener(solutionFile);
    case 'project': return { directory: dirname(resolve(solutionFile)) };
    case 'dom': await installBrowser(); break;
    case 'module': break;
    default: await import('@angular/compiler');
  }
  return import(pathToFileURL(solutionFile).href);
}
