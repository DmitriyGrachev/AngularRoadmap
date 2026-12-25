// Angular examples in lessons: `ts ng` must compile, `ts ng errors` must fail as quoted, `ts ng render` must produce the quoted HTML or console output.
import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { format, promisify } from 'node:util';
import { compileAngular, prepareAngular, resolveCompiled } from './solution-loader.mjs';

const thisFile = fileURLToPath(import.meta.url);

/** HTML without Angular's own attributes, comments and insignificant spaces, so that a lesson can show it nicely. */
export const plainHtml = html => html.replace(/<!--[^]*?-->/g, '').replace(/&nbsp;/g, ' ').replace(/ (_ng(host|content)-[\w-]+|ng-version)="[^"]*"/g, '').replace(/\s+/g, ' ').replace(/> </g, '><').replace(/> /g, '>').replace(/ </g, '<').trim();

/** Compiles all examples of a lesson at once: one start of the compiler instead of one per example. */
export async function compileExamples(examples, folder) {
  const found = new Map(examples.map(({ index }) => [`ng-${index}.ts`, []])), general = [];
  if (!examples.length) return { found, general };
  for (const { index, code } of examples) await writeFile(join(folder, `ng-${index}.ts`), code);
  const paths = examples.map(({ index }) => join(folder, `ng-${index}.ts`));
  for (const error of await compileAngular(paths, { rootDir: folder, outDir: join(folder, 'ng-out') })) (found.get(error.file) ?? general).push(error);
  return { found, general };
}

/** Renders the last exported class of every compiled example in a separate process and returns its HTML and console output. An example may bring `export const providers`. */
export async function renderExamples(examples, folder) {
  if (!examples.length) return [];
  await writeFile(join(folder, 'package.json'), '{"type":"module"}');
  const tasks = examples.map(({ index, code, clicks, wait, url, server }) => ({ file: join(folder, 'ng-out', `ng-${index}.js`), name: [...code.matchAll(/export class (\w+)/g)].at(-1)?.[1], clicks, wait, url, server }));
  const { stdout } = await promisify(execFile)(process.execPath, ['--disable-warning=ExperimentalWarning', thisFile, '--render', JSON.stringify(tasks)], { timeout: 60000, maxBuffer: 1 << 24 });
  return JSON.parse(stdout.split('\n').at(-1));
}

/** An example with `export const routes` is opened at the address from its fence. */
async function openRoutes(TestBed, routes, url) {
  const [{ provideRouter, Router, withComponentInputBinding }, { RouterTestingHarness }] = await Promise.all([import('@angular/router'), import('@angular/router/testing')]);
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding())] });
  const { fixture } = await RouterTestingHarness.create();
  await TestBed.inject(Router).navigateByUrl(url);
  return fixture;
}

if (process.argv[2] === '--render' && resolve(process.argv[1]) === thisFile) {
  resolveCompiled(); await prepareAngular();
  const { TestBed } = await import('@angular/core/testing'), results = [];
  for (const { file, name, clicks, wait, url, server: withServer } of JSON.parse(process.argv[3])) {
    // The previous example says goodbye before the output of this one is collected.
    TestBed.resetTestingModule(); document.body.replaceChildren();
    const printed = [];
    console.log = (...values) => { printed.push(format(...values)); };
    try {
      const example = await import(pathToFileURL(file).href);
      const providers = example.providers ? [...example.providers] : [];
      if (withServer) {
        // The teaching server answers from memory; every request and answer is printed.
        const [{ provideHttpClient }, { server }] = await Promise.all([import('@angular/common/http'), import('./lesson-targets/server.mjs')]);
        providers.unshift(provideHttpClient()); providers.push(...(await server({ delay: 20, log: console.log, login: withServer === true ? undefined : withServer })).providers);
      }
      TestBed.configureTestingModule({ providers });
      const fixture = url ? await openRoutes(TestBed, example.routes, url, []) : TestBed.createComponent(example[name]);
      await fixture.whenStable();
      for (const selector of clicks) { fixture.nativeElement.querySelector(selector).click(); await fixture.whenStable(); }
      if (wait) { await new Promise(resolve => setTimeout(resolve, wait)); await fixture.whenStable(); }
      results.push({ html: plainHtml(fixture.nativeElement.innerHTML), printed: printed.join('\n') });
    } catch (error) { const problem = `${error.name}: ${error.message}`; results.push({ html: problem, printed: problem }); }
  }
  process.stdout.write(`\n${JSON.stringify(results)}`);
  process.exit(0);
}
