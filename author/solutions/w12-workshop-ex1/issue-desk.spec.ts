// Готовый пример теста с harness и свой тест про «Закрыть».
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatMenuHarness } from '@angular/material/menu/testing';
import { MatTableHarness } from '@angular/material/table/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it } from 'vitest';
import { provideIcons } from './parts/icons';
import type { Issue, IssueStatus } from './parts/models';
import { routes } from './routes';

const issue = (id: string, title: string, status: IssueStatus = 'OPEN'): Issue =>
  ({ id, title, status, description: '', priority: 'LOW', createdAt: '2026-10-01T08:00:00Z' });

/** Открывает экран и отвечает на первый запрос списка. */
async function open(...items: Issue[]) {
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), provideHttpClientTesting(), provideIcons()] });
  const { fixture } = await RouterTestingHarness.create('/issues'), http = TestBed.inject(HttpTestingController);
  /** Отвечает на единственный запрос списка. Запрос уходит после перерисовки, поэтому сначала ждём её. */
  const answer = async (...items: Issue[]) => {
    await fixture.whenStable();
    http.expectOne(request => request.method === 'GET', 'список заявок').flush({ items, total: items.length, page: 0, size: 10 });
  };
  await answer(...items);
  // Меню и окна рисуются в конце body, поэтому ищем по всему документу, а не внутри страницы.
  return { http, answer, loader: TestbedHarnessEnvironment.documentRootLoader(fixture) };
}

describe('IssueDesk', () => {
  it('показывает заявки из ответа', async () => {
    const { loader } = await open(issue('ISS-001', 'Не приходит письмо'));

    const table = await loader.getHarness(MatTableHarness);
    const { title, status } = await table.getCellTextByColumnName();

    expect(title?.text[0]).toContain('Не приходит письмо');
    expect(status?.text).toEqual(['Открыта']);
  });

  it('закрывает заявку одним запросом и перечитывает список', async () => {
    const { http, answer, loader } = await open(issue('ISS-001', 'Не приходит письмо'));

    const menu = await loader.getHarness(MatMenuHarness.with({ selector: '[aria-label="Действия с ISS-001"]' }));
    await menu.clickItem({ text: 'Закрыть' });
    const request = http.expectOne({ method: 'PATCH', url: '/api/issues/ISS-001' });
    expect(request.request.body).toEqual({ status: 'DONE' });
    request.flush(issue('ISS-001', 'Не приходит письмо', 'DONE'));
    await answer(issue('ISS-001', 'Не приходит письмо', 'DONE'));

    const table = await loader.getHarness(MatTableHarness);
    expect((await table.getCellTextByColumnName())['status']?.text).toEqual(['Закрыта']);
    http.verify();
  });
});
