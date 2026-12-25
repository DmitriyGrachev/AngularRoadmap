import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeEventSource } from '../testing/fake-event-source';
import { signedIn } from '../testing/signed-in';
import { routes } from './app.routes';
import type { Issue, IssueStatus } from './models';

const issue = (id: string, status: IssueStatus = 'OPEN', title = `Заявка ${id}`): Issue => ({ id, title, description: '', status, priority: 'LOW', createdAt: '2026-10-01T08:00:00Z', version: 4 });

/** Список заявок и соединение с сервером, которыми управляет тест. */
async function open(...items: Issue[]) {
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), signedIn(), provideHttpClientTesting()] });
  const harness = await RouterTestingHarness.create('/issues'), http = TestBed.inject(HttpTestingController), router = TestBed.inject(Router);
  const stable = () => harness.fixture.whenStable();
  const find = <T extends HTMLElement>(selector: string) => harness.routeNativeElement!.querySelector<T>(selector);
  /** Запрос уходит не сразу: чтения по событиям и записи делают паузу. */
  const request = (method: string, url: string) => vi.waitFor(() => {
    const found = http.match(request => request.method === method && request.url === url).filter(({ cancelled }) => !cancelled).at(-1);
    if (!found) throw new Error(`Нет запроса ${method} ${url}.`);
    return found;
  }, { timeout: 2000 });
  const list = {
    find, stable,
    ids: () => [...harness.routeNativeElement!.querySelectorAll('.issue-id')].map(element => element.textContent),
    statuses: () => [...harness.routeNativeElement!.querySelectorAll('.issue-row .status')].map(element => element.textContent),
    async answer(...items: Issue[]) { (await request('GET', '/api/issues')).flush({ items, total: items.length, page: 0, size: 10 }); await stable(); },
    patch: (id: string) => request('PATCH', `/api/issues/${id}`),
    waiting: (method: string) => http.match(request => request.method === method).length,
    async choose(id: string, status: IssueStatus) {
      const field = find<HTMLSelectElement>(`.quick-status[aria-label*="${id}"]`)!;
      field.value = status;
      field.dispatchEvent(new Event('change'));
      await stable();
    },
    go: async (url: string) => { await router.navigateByUrl(url); await stable(); },
    changed: (id: string) => FakeEventSource.all.at(-1)!.send('issue', { kind: 'changed', id }),
  };
  await list.answer(...items);
  FakeEventSource.all.at(-1)!.accept();
  await list.answer(...items);
  return list;
}

describe('Живой список', () => {
  beforeEach(() => { FakeEventSource.all = []; });

  it('после возвращения показывает прежние строки, не дожидаясь ответа', async () => {
    const list = await open(issue('ISS-002'), issue('ISS-001'));
    await list.go('/saved');
    await list.go('/issues');
    expect(list.ids()).toEqual(['ISS-002', 'ISS-001']);
    expect(list.find('.updating')).not.toBeNull();

    await list.answer(issue('ISS-003'), issue('ISS-002'));
    expect(list.ids()).toEqual(['ISS-003', 'ISS-002']);
    expect(list.find('.updating')).toBeNull();
  });

  it('по событию обновляет содержимое строк на их местах', async () => {
    const list = await open(issue('ISS-002'), issue('ISS-001'));
    list.changed('ISS-001');
    await list.answer(issue('ISS-002'), issue('ISS-001', 'DONE'));
    expect(list.statuses()).toEqual(['Открыта', 'Закрыта']);
    expect(list.find('.news')).toBeNull();
  });

  it('не двигает строки, пока человек не попросит', async () => {
    const list = await open(issue('ISS-002'), issue('ISS-001'));
    list.changed('ISS-003');
    await list.answer(issue('ISS-003'), issue('ISS-002', 'DONE'));
    expect(list.ids()).toEqual(['ISS-002', 'ISS-001']);
    expect(list.statuses()).toEqual(['Закрыта', 'Открыта']);

    list.find('.show-news')!.click();
    await list.stable();
    expect(list.ids()).toEqual(['ISS-003', 'ISS-002']);
    expect(list.find('.news')).toBeNull();
  });

  it('держит выбор человека, пока сервер его не подтвердил', async () => {
    const list = await open(issue('ISS-001'));
    await list.choose('ISS-001', 'DONE');
    const patch = await list.patch('ISS-001');
    list.changed('ISS-001');
    await list.answer(issue('ISS-001', 'OPEN'));
    expect(list.statuses()).toEqual(['Закрыта']);

    patch.flush(issue('ISS-001', 'DONE'));
    await list.stable();
    expect(list.statuses()).toEqual(['Закрыта']);
    expect(list.find('.save-state')!.textContent.trim()).toBe('');
  });

  it('второй выбор отправляет после ответа на первый', async () => {
    const list = await open(issue('ISS-001'));
    await list.choose('ISS-001', 'DONE');
    const first = await list.patch('ISS-001');
    await list.choose('ISS-001', 'IN_PROGRESS');
    // Лишний запрос ушёл бы за это время.
    await new Promise(done => setTimeout(done, 50));
    expect(list.waiting('PATCH')).toBe(0);

    first.flush({ ...issue('ISS-001', 'DONE'), version: 5 });
    expect((await list.patch('ISS-001')).request.body).toEqual({ status: 'IN_PROGRESS', version: 5 });
    expect(list.statuses()).toEqual(['В работе']);
  });

  it('после обрыва связи перечитывает список', async () => {
    const list = await open(issue('ISS-001'));
    FakeEventSource.all.at(-1)!.drop();
    FakeEventSource.all.at(-1)!.accept();
    await list.answer(issue('ISS-001', 'DONE'));
    expect(list.statuses()).toEqual(['Закрыта']);
  });
});
