// What can be checked about the Spring project without Maven. Its own tests are JUnit: npm.cmd run practice:spring -- test
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { assembleDemo, readReport, springFolder } from './spring.mjs';

const author = join(import.meta.dirname, '../author/spring-api');
const files = async folder => (await readdir(folder, { recursive: true, withFileTypes: true })).filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name).slice(folder.length + 1).replaceAll('\\', '/'));

test('a report of surefire is read with Russian names and texts', () => {
  const xml = '<testsuite><testcase name="Нет заявки: 404" classname="tracker.ProblemsTest" time="0.1"/>\n<testcase name="Поле &quot;title&quot;" time="0"><failure message="[errors]&#10;expected: 1 &lt; 2" type="x">trace</failure><system-out>x</system-out></testcase><testcase name="Сбой" time="0"><error type="y">trace</error></testcase></testsuite>';
  assert.deepEqual(readReport(xml), [
    { name: 'Нет заявки: 404', ok: true, message: '' },
    { name: 'Поле "title"', ok: false, message: '[errors]\nexpected: 1 < 2' },
    { name: 'Сбой', ok: false, message: 'Ошибка без текста: смотрите журнал выше.' },
  ]);
});

test('every Java file that the learner edits can be taken back, and the contract names it', async () => {
  const starter = await files(join(springFolder, 'starter')), readme = await readFile(join(springFolder, 'README.md'), 'utf8');
  // The comments of the last workshop are designed by the learner: neither the starter nor the README names their classes.
  const solved = (await files(author)).filter(file => !file.includes('/comments/'));
  assert.deepEqual(solved.filter(file => !starter.includes(file)).sort(), ['crashes/Crash.java', 'crashes/CrashController.java', 'problems/Conflict.java'].map(file => `src/main/java/tracker/${file}`));
  assert.deepEqual(starter.filter(file => !solved.includes(file)), []);
  for (const file of solved) assert.ok(readme.includes(file.split('/').at(-1).slice(0, -5)), `${file} нет в README`);
});

test('the ready server is assembled apart from the files of the learner', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'spring-demo-'));
  t.after(() => rm(folder, { recursive: true, force: true, maxRetries: 5 }));
  const target = await assembleDemo(folder), ready = await files(target), solved = await files(author);
  for (const file of solved) assert.equal(await readFile(join(target, file), 'utf8'), await readFile(join(author, file), 'utf8'), file);
  for (const file of ['pom.xml', 'mvnw', 'mvnw.cmd', '.mvn/wrapper/maven-wrapper.properties', 'src/main/resources/application.yaml']) assert.ok(ready.includes(file), file);
  assert.deepEqual(ready.filter(file => /^(starter|target)\//.test(file)), []);
  assert.ok((await files(join(folder, 'practice/issue-api'))).includes('issues.json'));
});
