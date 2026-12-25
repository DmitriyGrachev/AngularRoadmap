import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeEventSource } from '../testing/fake-event-source';
import { signedIn } from '../testing/signed-in';
import { routes } from './app.routes';
import type { Step } from './models';
import { Questions } from './questions';
import { progressOf } from './steps';

const step = (id: string, title: string, minutes: number | null = 30, done = false): Step => ({ id, title, minutes, done });
const URL = '/api/issues/ISS-001/steps';

/** Страница в приложении и сервер, которым управляет тест. */
async function open(address: string) {
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), signedIn(), provideHttpClientTesting()] });
  const harness = await RouterTestingHarness.create(address), http = TestBed.inject(HttpTestingController), router = TestBed.inject(Router);
  const stable = () => harness.fixture.whenStable(), root = () => harness.routeNativeElement!;
  const all = <T extends HTMLElement>(selector: string) => [...root().querySelectorAll<T>(selector)];
  /** Очередь записи и чтение по событию уходят не сразу. */
  const request = (method: string, url = URL) => vi.waitFor(() => {
    const found = http.match(request => request.method === method && request.url === url).filter(({ cancelled }) => !cancelled).at(-1);
    if (!found) throw new Error(`Нет запроса ${method} ${url}.`);
    return found;
  }, { timeout: 2000 });
  return {
    all, stable, request, router,
    text: (selector: string) => root().querySelector(selector)?.textContent.trim() ?? null,
    titles: () => all<HTMLInputElement>('.step-title').map(({ value }) => value),
    async steps(...items: Step[]) { (await request('GET')).flush({ version: 1, items }); await stable(); },
    async click(selector: string, index = 0) { all(selector)[index].click(); await stable(); },
    async type(selector: string, index: number, value: string) {
      const field = all<HTMLInputElement>(selector)[index];
      field.value = value;
      field.dispatchEvent(new Event('input'));
      field.dispatchEvent(new Event('blur'));
      await stable();
    },
  };
}

describe('Итог', () => {
  it('складывает оставшееся и отдельно называет шаги без оценки', () => {
    expect(progressOf([step('1', 'Сделан', 10, true), step('2', 'Час', 60), step('3', 'Полчаса'), step('4', 'Неизвестно', null)])).toBe('Сделано 1 из 4, осталось 1 ч 30 мин, без оценки: 1');
  });

  it('не обещает, что осталось 0 минут', () => {
    expect(progressOf([step('1', 'Неизвестно', null)])).toBe('Сделано 0 из 1, без оценки: 1');
    expect(progressOf([])).toBe('Шагов пока нет.');
  });
});

describe('Редактор шагов', () => {
  beforeEach(() => { FakeEventSource.all = []; });

  it('даёт новому шагу номер из ответа, даже если его успели переставить', async () => {
    const page = await open('/issues/ISS-001/steps');
    await page.steps(step('s-1', 'Первый'));
    await page.click('.add-step');
    await page.type('.step-title', 1, 'Новый');
    await page.click('.save-plan');
    const first = await page.request('PUT');
    await page.click('.up', 1);
    first.flush({ version: 2, items: [step('s-1', 'Первый'), step('s-2', 'Новый', null)] });
    await page.stable();

    await page.click('.save-plan');
    expect((await page.request('PUT')).request.body.items.map((item: Step) => [item.id, item.title])).toEqual([['s-2', 'Новый'], ['s-1', 'Первый']]);
  });

  it('показывает отказ у той строки, которую отправили', async () => {
    const page = await open('/issues/ISS-001/steps');
    await page.steps(step('s-1', 'Первый'), step('s-2', 'Второй', 500));
    await page.type('.step-title', 0, 'Самый первый');
    await page.click('.save-plan');
    const sent = await page.request('PUT');
    await page.click('.up', 1);
    sent.flush({ type: 'urn:tracker:invalid', detail: 'Проверьте поля.', errors: [{ field: 'items[1].minutes', message: 'Слишком долго.' }] }, { status: 400, statusText: 'Bad Request' });
    await page.stable();

    expect(page.titles()).toEqual(['Второй', 'Самый первый']);
    expect(page.all('.step-minutes').map(field => field.getAttribute('aria-invalid'))).toEqual(['true', 'false']);
    expect(page.all('.step-row')[0].textContent).toContain('Слишком долго.');
  });

  it('спрашивает перед уходом, если шаг удалили', async () => {
    const page = await open('/issues/ISS-001/steps'), leave = vi.spyOn(TestBed.inject(Questions), 'leave').mockReturnValue(false);
    await page.steps(step('s-1', 'Первый'), step('s-2', 'Второй'));
    await page.click('.remove', 1);
    await page.router.navigateByUrl('/saved');
    expect(leave).toHaveBeenCalledOnce();
    expect(page.router.url).toBe('/issues/ISS-001/steps');
  });

  it('отличает своё сохранение от чужой правки', async () => {
    const page = await open('/issues/ISS-001/steps');
    await page.steps(step('s-1', 'Первый'));
    await page.type('.step-title', 0, 'Мой');
    await page.click('.save-plan');
    (await page.request('PUT')).flush({ version: 2, items: [step('s-1', 'Мой')] });
    await page.steps(step('s-1', 'Мой'));
    expect(page.text('.changed')).toBeNull();

    FakeEventSource.all.at(-1)!.accept();
    await page.steps(step('s-1', 'Коллега'));
    expect(page.text('.changed')).toContain('Шаги изменили');
    expect(page.titles()).toEqual(['Мой']);
  });
});

describe('Отметки', () => {
  beforeEach(() => { FakeEventSource.all = []; });

  it('сохраняют план вместе с шагом, который добавил коллега', async () => {
    const page = await open('/issues/ISS-001');
    (await page.request('GET', '/api/issues/ISS-001')).flush({ id: 'ISS-001', title: 'Заявка', description: '', status: 'OPEN', priority: 'LOW', createdAt: '2026-10-01T08:00:00Z', version: 4 });
    await page.stable();
    await page.steps(step('s-1', 'Первый'));
    await page.click('.step-check');
    expect(page.text('.steps-total')).toBe('Сделано 1 из 1');

    await page.steps(step('s-1', 'Первый'), step('s-2', 'Шаг коллеги'));
    expect((await page.request('PUT')).request.body).toEqual({ version: 1, items: [step('s-1', 'Первый', 30, true), step('s-2', 'Шаг коллеги')] });
  });
});
