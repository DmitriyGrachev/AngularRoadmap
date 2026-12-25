import { spawn } from 'node:child_process';
import { access, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const exists = path => access(path).then(() => true, () => false);

async function available() {
  const { lessons } = JSON.parse(await readFile(join(root, 'content/curriculum.json'), 'utf8'));
  const found = [];
  for (const lesson of lessons) if (await exists(join(root, 'practice/ui', `${lesson.id}-ex1`, 'preview.ts'))) found.push(`  ${lesson.id} — ${lesson.title}`);
  return found.join('\n');
}

/** Points the preview app at one lesson. Only its files are compiled, so unfinished work elsewhere cannot break it. */
export async function selectLesson(argument, { author = false, target = join(root, 'practice/ui/src') } = {}) {
  const id = String(argument ?? '').replace(/-ex1$/, '');
  if (!/^w\d{1,2}-(\d\d|workshop)$/.test(id) || !await exists(join(root, 'practice/ui', `${id}-ex1`, 'preview.ts')))
    throw new Error(`Укажите занятие, например: npm.cmd run practice:ui -- w7-01\nДоступны:\n${await available()}`);
  const exercise = join(root, 'practice/ui', `${id}-ex1`);
  let from = `../${id}-ex1`;
  if (author) {
    // The author's version is shown from a copy: the learner's files stay as they are.
    const copy = join(target, '.author', `${id}-ex1`);
    await rm(join(target, '.author'), { recursive: true, force: true });
    await cp(exercise, copy, { recursive: true, filter: source => !/[\\/]starter$/.test(source) });
    await cp(join(root, 'author/solutions', `${id}-ex1`), copy, { recursive: true });
    from = `./.author/${id}-ex1`;
  }
  const styles = await exists(join(exercise, 'styles.scss'));
  // A lesson may bring its own providers: routes, HTTP, settings.
  const config = /^export (const config\b|\{[^}]*\bconfig\b)/m.test(await readFile(join(exercise, 'preview.ts'), 'utf8'))
    ? `export { config } from '${from}/preview';` : `import type { ApplicationConfig } from '@angular/core';\nexport const config: ApplicationConfig = { providers: [] };`;
  await writeFile(join(target, 'current.ts'), `// Создан командой practice:ui, вручную не меняется.\n${config}\nexport { Preview } from '${from}/preview';\n`);
  await writeFile(join(target, 'current.scss'), styles ? `@use '${from}/styles';\n` : '');
  // Tests of this lesson only: the compiler must know their files in advance.
  await writeFile(join(target, 'tsconfig.current.json'), JSON.stringify({ extends: '../../../tsconfig.json', compilerOptions: { outDir: '../../../dist/out-tsc/ui-test', types: ['vitest/globals', '@angular/localize'] }, files: ['main.ts'], include: [`${from}/*.spec.ts`] }, null, 2));
  return id;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const options = process.argv.slice(2), author = options.includes('--author'), measure = options.includes('--measure'), build = measure || options.includes('--build'), test = options.includes('--test');
  try {
    const id = await selectLesson(options.find(option => !option.startsWith('--')), { author });
    if (measure && !await exists(join(root, 'practice/ui', `${id}-ex1`, 'measure.mjs'))) throw new Error('В этом занятии нечего измерять: нет файла measure.mjs.');
    console.log(`Занятие ${id}${author ? ', вариант автора' : ''}: ${build ? 'сборка' : test ? 'тесты' : 'http://127.0.0.1:4306'}. Остановить — Ctrl+C.`);
    await mkdir(join(root, 'dist'), { recursive: true });
    const command = build ? ['build', 'ui'] : test ? ['test', 'ui', `--watch=${options.includes('--watch')}`, '--include', `${author ? 'src/.author/' : ''}${id}-ex1/*.spec.ts`] : ['serve', 'ui', '--host', '127.0.0.1', '--port', '4306'];
    const child = spawn(process.execPath, [join(root, 'node_modules/@angular/cli/bin/ng.js'), ...command], { cwd: root, stdio: 'inherit' });
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill());
    child.on('close', code => {
      process.exitCode = code ?? 0;
      // The production build is what people get, so it is what a lesson measures.
      if (measure && code === 0) spawn(process.execPath, [join(root, 'practice/ui', `${id}-ex1`, 'measure.mjs')], { cwd: root, stdio: 'inherit' }).on('close', result => { process.exitCode = result ?? 0; });
    });
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
