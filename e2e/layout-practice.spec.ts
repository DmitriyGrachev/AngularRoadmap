import { expect, test } from '@playwright/test';
import { access, cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { join, resolve } from 'node:path';
import { createPracticeServer } from '../tools/practice-server.mjs';

// CSS-задания проверяет страница check.html. Здесь доказано, что она принимает эталон и отклоняет заготовку.
const root = resolve(import.meta.dirname, '..'), practice = join(root, 'practice/foundations');
const exists = (path: string) => access(path).then(() => true, () => false);

async function results(id: string, variant: 'starter' | 'author', open: (url: string) => Promise<string[]>) {
  const temporary = await mkdtemp(join(root, '.cache/layout-')), folder = join(temporary, 'foundations', id);
  try {
    await cp(join(practice, id), folder, { recursive: true });
    await cp(join(practice, 'layout-checker.js'), join(temporary, 'foundations/layout-checker.js'));
    await cp(variant === 'starter' ? join(practice, id, 'starter') : join(root, 'author/solutions', id), folder, { recursive: true });
    const server = await createPracticeServer(temporary);
    await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
    try { return await open(`http://127.0.0.1:${(server.address() as AddressInfo).port}/foundations/${id}/check.html`); }
    finally { server.closeAllConnections(); await new Promise(done => server.close(done)); }
  } finally { await rm(temporary, { recursive: true, force: true }); }
}

for (const id of ['w1-03-ex1', 'w1-04-ex1', 'w1-05-ex1', 'w1-workshop-ex1']) {
  test(`layout checks of ${id} accept the author solution and reject the starter`, async ({ page }) => {
    test.skip(!await exists(join(practice, id, 'check.html')), 'Задание ещё не создано.');
    const open = async (url: string) => {
      await page.goto(url);
      await expect(page.locator('html[data-result]')).toBeAttached();
      return page.locator('li.failed').allInnerTexts();
    };
    expect(await results(id, 'author', open)).toEqual([]);
    expect((await results(id, 'starter', open)).length).toBeGreaterThan(2);
    const listed = await page.locator('li').count();
    expect(listed).toBeGreaterThan(3);
  });
}

test('every page with a checker has a starter copy', async () => {
  for (const entry of await readdir(practice)) if (await exists(join(practice, entry, 'check.html'))) expect(await exists(join(practice, entry, 'starter')), entry).toBe(true);
});
