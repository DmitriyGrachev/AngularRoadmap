import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { signedIn } from '../testing/signed-in';
import { routes } from './app.routes';
import type { Issue } from './models';

const KEY = 'saved-issues';
const issue = (id: string): Issue => ({ id, title: `Заявка ${id}`, description: '', status: 'OPEN', priority: 'LOW', createdAt: '2026-10-01T08:00:00Z', version: 4 });

/** Страница по адресу. stored — что уже лежит в хранилище браузера. */
async function open(url: string, stored?: string) {
  if (stored !== undefined) localStorage.setItem(KEY, stored);
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), signedIn(), provideHttpClientTesting()] });
  const harness = await RouterTestingHarness.create(url), http = TestBed.inject(HttpTestingController);
  await harness.fixture.whenStable();
  const all = (selector: string) => [...harness.routeNativeElement!.querySelectorAll<HTMLElement>(selector)];
  const item = (id: string) => all('.saved-item').find(element => element.textContent.includes(id))!;
  return {
    http, all, item,
    request: (id: string) => http.expectOne(`/api/issues/${id}`),
    async settled() { await harness.fixture.whenStable(); },
    async press(id: string) {
      all('.star').find(button => button.getAttribute('aria-label')!.includes(id))!.click();
      await harness.fixture.whenStable();
    },
  };
}

describe('Избранное', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('хранит номера, последняя отмеченная — первая', async () => {
    const page = await open('/issues');
    page.http.expectOne(request => request.url === '/api/issues').flush({ items: [issue('ISS-001'), issue('ISS-002'), issue('ISS-003')], total: 3, page: 0, size: 10 });
    await page.settled();

    await page.press('ISS-001');
    await page.press('ISS-003');
    await page.press('ISS-002');
    await page.press('ISS-003');

    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual(['ISS-002', 'ISS-001']);
  });

  it.each(['{не JSON', 'null', '{"a":1}'])('хранилище с %s — это пустое избранное', async stored => {
    const page = await open('/saved', stored);
    expect(page.all('.empty').length).toBe(1);
    expect(page.all('.saved-item').length).toBe(0);
  });

  it('отказ одной заявки не мешает остальным, повтор касается только её', async () => {
    const page = await open('/saved', '["ISS-002","ISS-001"]');
    page.request('ISS-001').flush(issue('ISS-001'));
    page.request('ISS-002').flush(null, { status: 503, statusText: 'Service Unavailable' });
    await page.settled();
    expect(page.item('ISS-001').querySelector('.issue-title')?.textContent).toBe('Заявка ISS-001');

    page.item('ISS-002').querySelector<HTMLElement>('.retry')!.click();
    await page.settled();
    page.http.expectNone('/api/issues/ISS-001');
    page.request('ISS-002').flush(issue('ISS-002'));
    await page.settled();
    expect(page.item('ISS-002').querySelector('.issue-title')?.textContent).toBe('Заявка ISS-002');
  });

  it('удалённую заявку предлагает убрать, а не загрузить ещё раз', async () => {
    const page = await open('/saved', '["ISS-404"]');
    page.request('ISS-404').flush({ type: 'urn:tracker:not-found', detail: 'Заявка не найдена.' }, { status: 404, statusText: 'Not Found' });
    await page.settled();
    expect(page.all('.gone').length).toBe(1);
    expect(page.all('.retry').length).toBe(0);

    await page.press('ISS-404');
    expect(page.all('.empty').length).toBe(1);
  });
});
