import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { signedIn } from '../testing/signed-in';
import { routes } from './app.routes';
import type { Issue } from './models';

const issue: Issue = { id: 'ISS-003', title: 'Фильтр забывает выбор', description: 'Старое описание', status: 'OPEN', priority: 'MEDIUM', createdAt: '2026-10-01T08:00:00Z', version: 4 };

/** Открывает правку заявки ISS-003. Название не меняем, поэтому сервер о нём не спрашивают. */
async function edit() {
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), signedIn(), provideHttpClientTesting()] });
  const harness = await RouterTestingHarness.create('/issues/ISS-003/edit'), http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/issues/ISS-003').flush(issue);
  await harness.fixture.whenStable();
  const find = <T extends HTMLElement>(selector: string) => harness.routeNativeElement!.querySelector<T>(selector)!;
  return {
    http, find,
    stable: () => harness.fixture.whenStable(),
    async type(selector: string, value: string) {
      const field = find<HTMLInputElement>(selector);
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      await harness.fixture.whenStable();
    },
    save: () => find('button[type=submit]').click(),
  };
}

describe('IssueEditor', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    const http = TestBed.inject(HttpTestingController);
    // Счётчик в рамке спрашивает сервер сам. Здесь он не важен.
    http.match('/api/summary');
    http.verify();
  });

  it('отправляет только изменённое и один раз', async () => {
    const page = await edit();
    await page.type('#description', 'Новое описание');
    page.save();
    page.save();

    const request = page.http.expectOne({ method: 'PATCH', url: '/api/issues/ISS-003' });
    expect(request.request.body).toEqual({ description: 'Новое описание', version: 4 });

    request.flush({ ...issue, description: 'Новое описание', version: 5 });
    await page.stable();
    expect(TestBed.inject(Router).url).toBe('/issues/ISS-003');
    page.http.expectOne('/api/issues/ISS-003');
    page.http.expectOne('/api/issues/ISS-003/steps');
    page.http.expectOne('/api/issues/ISS-003/comments');
  });

  it('после отказа показывает причину у поля и сохраняет набранное', async () => {
    const page = await edit();
    await page.type('#description', 'Новое описание');
    page.save();
    page.http.expectOne({ method: 'PATCH', url: '/api/issues/ISS-003' })
      .flush({ type: 'urn:tracker:invalid', detail: 'Проверьте поля.', errors: [{ field: 'description', message: 'Не более 2000 символов.' }] }, { status: 400, statusText: 'Bad Request' });
    await page.stable();

    expect(page.find('#description-error').textContent).toBe('Не более 2000 символов.');
    expect(page.find<HTMLTextAreaElement>('#description').value).toBe('Новое описание');
  });
});
