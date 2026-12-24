import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it } from 'vitest';
import type { Issue, Page } from './models';
import { routes } from './routes';

const issue = (id: string, title: string): Issue => ({ id, title, description: '', status: 'OPEN', priority: 'LOW', createdAt: '2026-10-01T08:00:00Z' });
const answer = (items: Issue[], total = items.length): Page<Issue> => ({ items, total, page: 0, size: 10 });

/** Открывает страницу по адресу. Вместо сервера — HttpTestingController: на запросы отвечает сам тест. */
async function open(url: string) {
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), provideHttpClientTesting()] });
  const harness = await RouterTestingHarness.create(url), http = TestBed.inject(HttpTestingController), router = TestBed.inject(Router);
  return {
    http,
    /** Единственный запрос списка. Если их ноль или два, тест упадёт. */
    request: () => http.expectOne(request => request.url === '/api/issues'),
    text: () => harness.routeNativeElement?.textContent ?? '',
    find: <T extends Element>(selector: string) => harness.routeNativeElement?.querySelector<T>(selector) ?? null,
    stable: () => harness.fixture.whenStable(),
    url: () => router.url,
  };
}

describe('IssuesPage', () => {
  // Ни один тест не должен оставить запрос без ответа.
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('показывает заявки из ответа', async () => {
    const page = await open('/issues');
    const request = page.request();
    expect(request.request.params.get('page')).toBe('0');

    request.flush(answer([issue('ISS-001', 'Не приходит письмо')]));
    await page.stable();

    expect(page.text()).toContain('Не приходит письмо');
  });

  // TODO: ваши тесты
});
