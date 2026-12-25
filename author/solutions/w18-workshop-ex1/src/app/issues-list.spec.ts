import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { signedIn } from '../testing/signed-in';
import { routes } from './app.routes';
import type { Issue, Page } from './models';

const answer = (total: number, ...titles: string[]): Page<Issue> => ({
  items: titles.map((title, index) => ({ id: `ISS-${index}`, title, description: '', status: 'OPEN', priority: 'LOW', createdAt: '2026-10-01T08:00:00Z', version: 4 })),
  total, page: 0, size: 10,
});

async function open(url: string) {
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), signedIn(), provideHttpClientTesting()] });
  const harness = await RouterTestingHarness.create(url), http = TestBed.inject(HttpTestingController), router = TestBed.inject(Router);
  // Счётчик в рамке спрашивает сервер сам. Здесь он не важен.
  http.match('/api/summary').forEach(request => request.flush({ OPEN: 0 }));
  return {
    request: () => http.expectOne(request => request.url === '/api/issues'),
    find: (selector: string) => harness.routeNativeElement!.querySelector<HTMLElement>(selector),
    stable: () => harness.fixture.whenStable(),
    go: (address: string) => router.navigateByUrl(address).then(() => harness.fixture.whenStable()),
  };
}

describe('IssuesList', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('после отказа повторяет тот же запрос', async () => {
    const page = await open('/issues?status=DONE');
    page.request().flush(null, { status: 503, statusText: 'Service Unavailable' });
    await page.stable();
    expect(page.find('.failed p')?.textContent).toBe('Сервер сейчас не отвечает. Попробуйте ещё раз позже.');

    page.find('.retry')!.click();
    await page.stable();
    const second = page.request();
    expect(second.request.params.get('status')).toBe('DONE');
    second.flush(answer(1, 'Починить звонок'));
    await page.stable();

    expect(page.find('.failed')).toBeNull();
    expect(page.find('.issue-title')?.textContent).toBe('Починить звонок');
  });

  it('держит прежние строки, пока грузится следующая страница', async () => {
    const page = await open('/issues');
    page.request().flush(answer(11, 'Первая'));
    await page.stable();

    await page.go('/issues?page=2');
    expect(page.find('.issue-title')?.textContent).toBe('Первая');
    expect(page.find('.issue-list')?.getAttribute('aria-busy')).toBe('true');

    page.request().flush(answer(11, 'Одиннадцатая'));
    await page.stable();
    expect(page.find('.issue-title')?.textContent).toBe('Одиннадцатая');
  });
});
