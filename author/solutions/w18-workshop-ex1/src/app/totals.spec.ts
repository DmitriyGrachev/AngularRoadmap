import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { signedIn } from '../testing/signed-in';
import { routes } from './app.routes';

async function open(url: string) {
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), signedIn(), provideHttpClientTesting()] });
  const harness = await RouterTestingHarness.create(url), http = TestBed.inject(HttpTestingController);
  const links = () => [...harness.routeNativeElement!.querySelectorAll<HTMLAnchorElement>('.totals a')];
  return {
    http,
    texts: () => links().map(link => link.textContent.replace(/\s+/g, ' ').trim()),
    current: () => links().filter(link => link.getAttribute('aria-current')).map(link => link.textContent.trim().split(' ')[0]),
    stable: () => harness.fixture.whenStable(),
    async press(label: string) {
      links().find(link => link.textContent.trim().startsWith(label))!.click();
      await harness.fixture.whenStable();
      return decodeURI(TestBed.inject(Router).url);
    },
  };
}

describe('Цифры по статусам', () => {
  // Списки заявок здесь не важны, но и лишних запросов сводки быть не должно.
  afterEach(() => {
    const http = TestBed.inject(HttpTestingController);
    http.match(request => request.url === '/api/issues');
    http.verify();
  });

  it('показывают один ответ сервера', async () => {
    const page = await open('/issues?status=DONE&q=отчёт');
    page.http.expectOne('/api/summary').flush({ OPEN: 15, IN_PROGRESS: 7, DONE: 10 });
    await page.stable();
    expect(page.texts()).toEqual(['Все 32', 'Открыта 15', 'В работе 7', 'Закрыта 10']);
    expect(page.current()).toEqual(['Закрыта']);
  });

  it('до ответа и после отказа числа неизвестны', async () => {
    const page = await open('/issues'), unknown = ['Все —', 'Открыта —', 'В работе —', 'Закрыта —'];
    expect(page.texts()).toEqual(unknown);
    page.http.expectOne('/api/summary').flush(null, { status: 503, statusText: 'Service Unavailable' });
    await page.stable();
    expect(page.texts()).toEqual(unknown);
  });

  it('меняют только статус и возвращают на первую страницу', async () => {
    const page = await open('/issues?q=отчёт&sort=title&page=3');
    page.http.expectOne('/api/summary').flush(null, { status: 503, statusText: 'Service Unavailable' });
    expect(await page.press('Открыта')).toBe('/issues?q=отчёт&sort=title&status=OPEN');
    expect(await page.press('Все')).toBe('/issues?q=отчёт&sort=title');
  });
});
