import assert from 'node:assert/strict';
import test from 'node:test';
import { access, readFile } from 'node:fs/promises';

const read = file => readFile(new URL(`../${file}`, import.meta.url), 'utf8');
const page = await read('content/reference.md');
const { scripts, dependencies, devDependencies, engines } = JSON.parse(await read('package.json'));

test('links of the reference lead to existing lessons', async () => {
  const { lessons } = JSON.parse(await read('content/curriculum.json')), ids = new Set(lessons.map(lesson => lesson.id));
  const links = [...page.matchAll(/\[([^\]]+)\]\(\/lessons\/([^)]+)\)/g)];
  assert.ok(links.length > 100);
  for (const [, text, id] of links) {
    assert.ok(ids.has(id), `нет урока ${id}`);
    if (/^w\d/.test(text)) assert.equal(text, id, 'подпись ссылки называет другой урок');
  }
});

test('commands and addresses of the reference are the ones of the project', async () => {
  for (const [, name] of page.matchAll(/npm\.cmd run ([\w:]+)/g)) assert.ok(scripts[name], `нет команды ${name}`);
  for (const [, name, port] of page.matchAll(/`npm\.cmd run ([\w:]+)[^`]*` \| \[(\d+)\]\(http:\/\/127\.0\.0\.1:\2/g)) {
    const own = /--port (\d+)/.exec(scripts[name])?.[1];
    if (own) assert.equal(own, port, name);
  }
  for (const [, from, to] of page.matchAll(/^Copy-Item -Recurse -Force (\S+) (\S+)$/gm)) {
    await access(new URL(`../${from.replace(/\/\*$/, '')}`, import.meta.url)); await access(new URL(`../${to}`, import.meta.url));
  }
});

test('versions of the reference are the pinned ones', async () => {
  const pom = await read('practice/spring-api/pom.xml'), all = { ...dependencies, ...devDependencies };
  const row = name => new RegExp(`^\\| ${name} \\| ([^|]+) \\|$`, 'm').exec(page)?.[1];
  const pinned = {
    'Angular': all['@angular/core'], 'TypeScript': all.typescript, 'RxJS': all.rxjs, 'Angular Material и CDK': all['@angular/material'], 'Bootstrap': all.bootstrap, 'ng-bootstrap': all['@ng-bootstrap/ng-bootstrap'],
    'NgRx и SignalStore': all['@ngrx/signals'], 'Vitest': all.vitest, 'Playwright': all['@playwright/test'],
    'Spring Boot': /<artifactId>spring-boot-starter-parent<\/artifactId>\s*<version>([^<]+)</.exec(pom)[1], 'Java': /<java\.version>([^<]+)</.exec(pom)[1],
  };
  for (const [name, version] of Object.entries(pinned)) assert.equal(row(name), version, name);
  assert.ok(row('Node\\.js').startsWith(/\^(22[\d.]+)/.exec(engines.node)[1]));
});
