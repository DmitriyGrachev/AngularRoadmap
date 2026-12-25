import test from 'node:test';
import assert from 'node:assert/strict';
import { component, render } from './lesson-targets/render.mjs';
import { prepareAngular } from './solution-loader.mjs';

test('what a check has opened is closed together with it, even if the check fails', async () => {
  await prepareAngular();
  const { Component, DestroyRef, inject } = await import('@angular/core');
  let open = 0;
  class Page { constructor() { open++; inject(DestroyRef).onDestroy(() => open--); } }
  Component({ selector: 'test-page', template: 'Страница' })(Page);
  const { checks } = component({
    passes: async () => { const view = await render(Page); assert.equal(open, 1); assert.match(view.element.textContent, /Страница/); },
    fails: async () => { await render(Page); assert.equal(open, 1); throw new Error('Условие не выполнено.'); },
  }, 'page.ts');
  await checks.passes(); assert.equal(open, 0);
  await assert.rejects(checks.fails(), /^Error: Условие не выполнено\.$/); assert.equal(open, 0);
  assert.equal(document.body.childElementCount, 0);
});
