// Готовый файл: путь от исходников до проверенного выпуска. Запуск: npm.cmd run practice:release
// То же делает сервер сборки в любой команде, меняется только запись: GitHub Actions, GitLab CI, Jenkins, TeamCity.
import { spawn } from 'node:child_process';
import { copyFile, mkdir, readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openSpring, packSpring, portIsFree, springFolder, testSpring } from '../../tools/spring.mjs';
import { smoke } from './smoke.mjs';

const root = resolve(import.meta.dirname, '../..'), page = join(root, 'dist/issue-tracker/browser'), releases = join(root, 'dist/releases');

/** Программа из node_modules. Удалась, если её код 0. */
const tool = (path, ...args) => new Promise(done => { spawn(process.execPath, [join(root, 'node_modules', path), ...args], { cwd: root, stdio: 'inherit' }).on('close', code => done(code === 0)); });
const ng = (...args) => tool('@angular/cli/bin/ng.js', ...args);

/** Сначала быстрое и частое, в конце медленное. */
const steps = [
  ['Правила кода', () => ng('lint', 'issue-tracker')],
  ['Тесты трекера', () => ng('test', 'issue-tracker', '--watch=false')],
  ['Сборка: шаблоны и размер', () => ng('build', 'issue-tracker')],
  ['Тесты сервера', async () => (await testSpring()).ok],
  ['Упаковка: страница и сервер в одном файле', packSpring],
  ['Готовый файл в настоящем браузере', tryOut],
  ['Выпуск', keep],
];

/** Проверяем тот самый файл, который получат люди, а не исходники рядом с ним. */
async function tryOut() {
  const server = await openSpring();
  try {
    return await smoke(server.url) && await tool('@playwright/test/cli.js', 'test', '--config', 'practice/e2e/playwright.config.ts');
  } finally { await server.stop(); }
}

async function keep() {
  const [, version] = /\bmain-([A-Z0-9]{8})\.js/.exec(await readFile(join(page, 'index.html'), 'utf8')) ?? [], now = new Date(), two = number => String(number).padStart(2, '0');
  const folder = join(releases, `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}-${version}`), maps = (await readdir(page)).filter(name => name.endsWith('.map'));
  await mkdir(join(folder, 'maps'), { recursive: true });
  await copyFile(join(springFolder, 'target/tracker.jar'), join(folder, 'tracker.jar'));
  // Карта переводит место из отчёта о сбое в строку исходного кода. Нужна она нам, поэтому в tracker.jar её нет.
  for (const name of maps) await copyFile(join(page, name), join(folder, 'maps', name));
  console.log(`Выпуск ${version}: ${relative(root, join(folder, 'tracker.jar'))}`);
  if (!maps.length) console.log('Карт кода нет, и место из отчёта о сбое не перевести. В angular.json: "sourceMap": { "scripts": true, "hidden": true }.');
  return true;
}

/** Первая неудача останавливает всё: дальше проверять нечего. */
export async function pipeline(list, print = console.log) {
  for (const [index, [name, work]] of list.entries()) {
    print(`\n── ${index + 1} из ${list.length}. ${name}`);
    const started = Date.now(), ok = await work().catch(error => { print(error.message); return false; });
    if (!ok) { print(`\nВыпуска не будет: не прошёл шаг «${name}».`); return false; }
    print(`   ${Math.round((Date.now() - started) / 1000)} с`);
  }
  return true;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (await portIsFree(8080)) process.exitCode = await pipeline(steps) ? 0 : 1;
  else { console.error('Порт 8080 занят. Остановите practice:spring или practice:api: выпуск запустит свой сервер.'); process.exitCode = 1; }
}
