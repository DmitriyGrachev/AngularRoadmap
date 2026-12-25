// What can be checked about the Spring project without Maven. Its own tests are JUnit: npm.cmd run practice:spring -- test
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { readReport, springFolder } from './spring.mjs';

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
  const solved = await files(author), starter = await files(join(springFolder, 'starter')), readme = await readFile(join(springFolder, 'README.md'), 'utf8');
  assert.deepEqual(solved.filter(file => !starter.includes(file)), ['src/main/java/tracker/problems/Conflict.java']);
  assert.deepEqual(starter.filter(file => !solved.includes(file)), []);
  for (const file of solved) assert.ok(readme.includes(file.split('/').at(-1).slice(0, -5)), `${file} нет в README`);
});
