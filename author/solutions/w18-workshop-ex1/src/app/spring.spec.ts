import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeEventSource } from '../testing/fake-event-source';
import { OLGA } from '../testing/signed-in';
import { App } from './app';
import { routes } from './app.routes';
import type { Issue } from './models';
import { resumeSession } from './resume';

const issue: Issue = { id: 'ISS-003', title: 'Фильтр забывает выбор', description: 'Старое описание', status: 'OPEN', priority: 'MEDIUM', createdAt: '2026-10-01T08:00:00Z', version: 4 };
const NOBODY = { type: 'urn:tracker:unauthorized', detail: 'Войдите, чтобы продолжить.' };

/** Приложение целиком: вместе с шапкой, окном входа и перехватчиком. Сервером управляет тест. */
async function start(url: string, user: typeof OLGA | null = OLGA) {
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), provideHttpClient(withInterceptors([resumeSession])), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(App), http = TestBed.inject(HttpTestingController), router = TestBed.inject(Router);
  const page: HTMLElement = fixture.nativeElement, stable = () => fixture.whenStable();
  const find = <T extends HTMLElement>(selector: string) => page.querySelector<T>(selector);
  /** Чтения по событиям и повтор после входа уходят не сразу. */
  const request = (method: string, path: string) => vi.waitFor(() => {
    const found = http.match(request => request.method === method && request.url === path).filter(({ cancelled }) => !cancelled).at(-1);
    if (!found) throw new Error(`Нет запроса ${method} ${path}.`);
    return found;
  }, { timeout: 2000 });
  const type = async (selector: string, value: string) => {
    const field = find<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await stable();
  };
  const navigation = router.navigateByUrl(url), who = await request('GET', '/api/session');
  if (user) who.flush(user); else who.flush(NOBODY, { status: 401, statusText: 'Unauthorized' });
  await navigation;
  await stable();
  return {
    find, request, router, stable, type,
    waiting: (method: string) => http.match(request => request.method === method).length,
    async reply(method: string, path: string, body: object) { (await request(method, path)).flush(body); await stable(); },
    async refuse(method: string, path: string, status: number, body: object) { (await request(method, path)).flush(body, { status, statusText: 'Отказ' }); await stable(); },
    async submit(form: string) { find<HTMLFormElement>(form)!.requestSubmit(); await stable(); },
  };
}

beforeEach(() => { FakeEventSource.all = []; localStorage.clear(); });

describe('Вход', () => {
  it('возвращает по адресу, который открывали', async () => {
    const page = await start('/issues?status=DONE', null);
    expect(page.find('.login')).not.toBeNull();
    await page.type('.login [name=login]', 'olga');
    await page.type('.login [name=password]', 'olga123');
    await page.submit('.login');
    await page.reply('POST', '/api/session', OLGA);
    expect(page.router.url).toBe('/issues?status=DONE');
  });

  it('после конца сессии повторяет правку со свежей меткой', async () => {
    const page = await start('/issues/ISS-003/edit');
    await page.reply('GET', '/api/issues/ISS-003', issue);
    await page.type('#description', 'Новое описание');
    document.cookie = 'XSRF-TOKEN=old';
    await page.submit('app-issue-form form');
    await page.refuse('PATCH', '/api/issues/ISS-003', 401, NOBODY);
    expect(page.find<HTMLDialogElement>('dialog')!.open).toBe(true);

    await page.type('dialog [name=password]', 'olga123');
    await page.submit('dialog form');
    document.cookie = 'XSRF-TOKEN=new';
    await page.reply('POST', '/api/session', OLGA);
    const { request } = await page.request('PATCH', '/api/issues/ISS-003');
    expect(request.headers.get('X-XSRF-TOKEN')).toBe('new');
    expect(request.body).toEqual({ description: 'Новое описание', version: 4 });
  });

  it('фоновое чтение не открывает окно, а сообщает в шапке', async () => {
    const page = await start('/issues');
    await page.reply('GET', '/api/issues', { items: [issue], total: 1, page: 0, size: 10 });
    FakeEventSource.all.at(-1)!.accept();
    await page.refuse('GET', '/api/issues', 401, NOBODY);
    expect(page.find<HTMLDialogElement>('dialog')!.open).toBe(false);
    expect(page.find('.ended')?.textContent).toContain('Вход закончился');
  });
});

describe('Чужие правки', () => {
  it('разные поля соединяются, и правка уходит с новой версией', async () => {
    const page = await start('/issues/ISS-003/edit');
    await page.reply('GET', '/api/issues/ISS-003', issue);
    await page.type('#description', 'Новое описание');
    await page.submit('app-issue-form form');
    await page.refuse('PATCH', '/api/issues/ISS-003', 409, { type: 'urn:tracker:conflict', detail: 'Изменил другой.', current: { ...issue, priority: 'LOW', version: 5 } });
    expect((await page.request('PATCH', '/api/issues/ISS-003')).request.body).toEqual({ description: 'Новое описание', version: 5 });
    expect(page.find<HTMLSelectElement>('#priority')!.value).toBe('LOW');
  });

  it('спорное поле ждёт решения', async () => {
    const page = await start('/issues/ISS-003/edit');
    await page.reply('GET', '/api/issues/ISS-003', issue);
    await page.type('#description', 'Моё описание');
    await page.submit('app-issue-form form');
    await page.refuse('PATCH', '/api/issues/ISS-003', 409, { type: 'urn:tracker:conflict', detail: 'Изменил другой.', current: { ...issue, description: 'Описание коллеги', version: 5 } });
    expect(page.find('.dispute .theirs')?.textContent).toBe('Описание коллеги');
    await page.submit('app-issue-form form');
    expect(page.waiting('PATCH')).toBe(0);

    page.find('.keep-mine')!.click();
    await page.stable();
    await page.submit('app-issue-form form');
    expect((await page.request('PATCH', '/api/issues/ISS-003')).request.body).toEqual({ description: 'Моё описание', version: 5 });
  });
});

describe('Создание', () => {
  it('после потерянного ответа повторяется с тем же ключом', async () => {
    const page = await start('/issues/new');
    await page.type('#title', 'Не открывается вложение');
    await page.reply('GET', '/api/titles', { taken: false });
    await page.submit('app-issue-form form');
    const first = await page.request('POST', '/api/issues');
    first.flush(null, { status: 504, statusText: 'Gateway Timeout' });
    await page.stable();
    expect(page.find('.unknown')?.textContent).toContain('вторая не появится');

    await page.submit('app-issue-form form');
    const second = await page.request('POST', '/api/issues'), key = second.request.headers.get('Idempotency-Key');
    expect(key).toBeTruthy();
    expect(key).toBe(first.request.headers.get('Idempotency-Key'));
  });
});
