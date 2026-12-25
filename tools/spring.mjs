import { spawn } from 'node:child_process';
import { cp, readdir, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(import.meta.dirname, '..'), windows = process.platform === 'win32';
export const springFolder = join(root, 'practice/spring-api');

/** Java writes in the code page of the console; a pipe gets UTF-8, so Russian text survives on any Windows. */
const env = () => ({ ...process.env, JAVA_TOOL_OPTIONS: `${process.env.JAVA_TOOL_OPTIONS ?? ''} -Dstdout.encoding=UTF-8 -Dstderr.encoding=UTF-8`.trim() });
const noise = /^Picked up |^OpenJDK 64-Bit Server VM warning|^WARNING: /;

function run(command, args, { cwd, shell = false, show = () => true }) {
  const options = { cwd, shell, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: env() };
  // A shell gets one line: with a separate list of arguments newer Node versions print a warning.
  const child = shell ? spawn([command, ...args].join(' '), options) : spawn(command, args, options);
  let output = '';
  for (const stream of [child.stdout, child.stderr]) {
    let rest = '';
    stream.setEncoding('utf8');
    stream.on('data', text => {
      output += text;
      const lines = (rest + text).split(/\r?\n/); rest = lines.pop();
      for (const line of lines) if (!noise.test(line) && show(line)) console.log(line);
    });
  }
  return { child, done: new Promise(done => {
    child.once('error', error => { console.error(`Не запускается ${command}: ${error.message}. Нужен JDK 21 в PATH.`); done({ code: 1, output }); });
    child.once('close', code => done({ code, output }));
  }) };
}

/** The wrapper downloads its own Maven once: nothing has to be installed. */
const maven = (args, { cwd = springFolder, show } = {}) => run(windows ? 'mvnw.cmd' : './mvnw', ['-B', '-ntp', '-q', ...args], { cwd, shell: windows, show }).done;

export const portIsFree = port => new Promise(done => { const probe = createServer().once('error', () => done(false)).once('listening', () => probe.close(() => done(true))); probe.listen(port, '127.0.0.1'); });
const unescape = text => text.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&amp;', '&');

/** Test names and refusals from the XML reports of surefire. */
export function readReport(xml) {
  return [...xml.matchAll(/<testcase name="([^"]*)"[^>]*?(?:\/>|>([^]*?)<\/testcase>)/g)].map(([, name, body = '']) => {
    const refusal = /<(?:failure|error)(?: message="([^"]*)")?/.exec(body);
    return { name: unescape(name), ok: !refusal, message: refusal ? unescape(refusal[1] ?? 'Ошибка без текста: смотрите журнал выше.').trim() : '' };
  });
}

export async function testSpring(pattern, { cwd = springFolder, print = console.log } = {}) {
  const reports = join(cwd, 'target/surefire-reports');
  await rm(reports, { recursive: true, force: true, maxRetries: 5 });
  const { code, output } = await maven(['test', ...pattern ? [`-Dtest=${pattern}`] : [], '-Dsurefire.failIfNoSpecifiedTests=false'], { cwd, show: () => false });
  const files = await readdir(reports).catch(() => []), results = [];
  for (const file of files.filter(name => name.endsWith('.xml')).sort()) results.push(...readReport(await readFile(join(reports, file), 'utf8')));
  if (!results.length) {
    const reasons = output.split(/\r?\n/).filter(line => line.startsWith('[ERROR]') && line.length > 9).slice(0, 12).join('\n');
    print(reasons || (code === 0 ? `Таких проверок нет${pattern ? `: ${pattern}` : ''}.` : output.slice(-3000)));
    return { ok: false, results };
  }
  for (const { name, ok, message } of results) print(`${ok ? '✓' : '✗'} ${name}${ok ? '' : `\n  ${message.replace(/\s*\n\s*/g, '\n  ')}`}`);
  const passed = results.filter(({ ok }) => ok).length;
  print(`\nПройдено ${passed} из ${results.length}.`);
  return { ok: passed === results.length, results };
}

/** The author's finished server in a folder of its own: the learner's files stay as they are. */
export async function assembleDemo(folder = join(root, '.cache/spring-demo')) {
  const target = join(folder, 'practice/spring-api');
  await rm(join(target, 'src'), { recursive: true, force: true, maxRetries: 5 });
  await cp(springFolder, target, { recursive: true, filter: source => !['target', 'starter'].includes(basename(source)) });
  await cp(join(root, 'author/spring-api/src'), join(target, 'src'), { recursive: true });
  await cp(join(root, 'practice/issue-api'), join(folder, 'practice/issue-api'), { recursive: true });
  return target;
}

/** One file with the server and the page. Files of an earlier page build would stay in target and get into the file too, so they go first. */
export async function packSpring({ cwd = springFolder } = {}) {
  await rm(join(cwd, 'target/classes/static'), { recursive: true, force: true, maxRetries: 5 });
  return (await maven(['package', '-DskipTests'], { cwd })).code === 0;
}

/** Starts the packed server and waits for its first answer. */
export async function openSpring({ cwd = springFolder, show = () => false } = {}) {
  const { child, done } = run('java', ['-jar', join(cwd, 'target/tracker.jar')], { cwd, show });
  process.once('exit', () => child.kill());
  let over = false, answers = false;
  void done.then(() => { over = true; });
  while (!answers && !over) {
    await new Promise(next => setTimeout(next, 200));
    answers = await fetch('http://127.0.0.1:8080/panel').then(answer => answer.ok, () => false);
  }
  if (over) throw new Error(`Сервер не запустился. Посмотрите его журнал: java -jar ${join(cwd, 'target/tracker.jar')}`);
  return { child, done, url: 'http://127.0.0.1:8080', stop: async () => { child.kill(); await done; } };
}

async function start(cwd = springFolder) {
  if (!await portIsFree(8080)) { console.error('Порт 8080 занят. Скорее всего, работает practice:api: остановите его (Ctrl+C), оба сервера отвечают на одном адресе.'); return 1; }
  console.log('Собираю сервер. В первый раз Maven скачивает библиотеки, это несколько минут.');
  if (!await packSpring({ cwd })) return 1;
  const { child, done } = await openSpring({ cwd, show: line => line.trim() !== '' });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill());
  console.log('Сервер готов: http://127.0.0.1:8080, пульт — http://127.0.0.1:8080/panel. Остановка — Ctrl+C.');
  return (await done).code ?? 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [action, ...patterns] = process.argv.slice(2);
  if (action === undefined) process.exitCode = await start();
  else if (action === 'demo') process.exitCode = await start(await assembleDemo());
  else if (action === 'test') process.exitCode = (await testSpring(patterns.join(','))).ok ? 0 : 1; // PowerShell turns A,B into two arguments
  else { console.error('Команды: npm.cmd run practice:spring — запустить, npm.cmd run practice:spring -- test [ProblemsTest] — проверить, npm.cmd run practice:spring -- demo — запустить готовый сервер автора.'); process.exitCode = 1; }
}
