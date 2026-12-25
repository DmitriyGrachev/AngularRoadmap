import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { signedIn } from '../testing/signed-in';
import { routes } from './app.routes';
import { audit } from './audit';

const issue = (id: string) => ({ id, title: `Заявка ${id}`, description: '', status: 'OPEN', priority: 'LOW', createdAt: '2026-10-01T08:00:00Z', version: 4 });

/** Избранное с такими номерами. */
async function open(...ids: string[]) {
  localStorage.setItem('saved-issues', JSON.stringify(ids));
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), signedIn(), provideHttpClientTesting()] });
  const harness = await RouterTestingHarness.create('/saved'), http = TestBed.inject(HttpTestingController);
  await harness.fixture.whenStable();
  const page = harness.routeNativeElement!;
  /** Запросы, которые ещё ждут ответа. match забирает их из очереди, поэтому они остаются у теста. */
  const open = new Map<string, ReturnType<typeof http.match>[number]>();
  const waiting = () => {
    for (const request of http.match(({ url }) => /^\/api\/issues\//.test(url))) open.set(request.request.url.slice(-7), request);
    for (const [id, request] of open) if (request.cancelled) open.delete(id);
    return [...open.keys()];
  };
  const take = (id: string) => { waiting(); const request = open.get(id)!; open.delete(id); return request; };
  return {
    page, waiting,
    text: (selector: string) => page.querySelector(selector)?.textContent.trim(),
    async ready(...ids: string[]) { for (const id of ids) { take(id).flush(issue(id)); await harness.fixture.whenStable(); } },
    async send(id: string, body: object) { take(id).flush(body); await harness.fixture.whenStable(); },
    async fail(id: string, status: number) { take(id).flush(status === 404 ? { type: 'urn:tracker:not-found', detail: 'Заявка не найдена.' } : null, { status, statusText: 'Отказ' }); await harness.fixture.whenStable(); },
    async press(selector: string) { page.querySelector<HTMLElement>(selector)!.click(); await harness.fixture.whenStable(); },
  };
}

describe('Большое избранное', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('загружает по две заявки: следующая начинается, когда закончилась одна из начатых', async () => {
    const saved = await open('ISS-001', 'ISS-002', 'ISS-003', 'ISS-004');
    expect(saved.waiting()).toEqual(['ISS-001', 'ISS-002']);

    await saved.ready('ISS-002');
    expect(saved.waiting()).toEqual(['ISS-001', 'ISS-003']);
  });

  it('убранную заявку не загружает, начатый запрос отменяет', async () => {
    const saved = await open('ISS-001', 'ISS-002', 'ISS-003', 'ISS-004');
    await saved.press('.star[aria-label*="ISS-003"]');
    await saved.press('.star[aria-label*="ISS-001"]');
    expect(saved.waiting()).toEqual(['ISS-002', 'ISS-004']);
  });

  it('повторяет только неудачные и сообщает итог', async () => {
    const saved = await open('ISS-001', 'ISS-002', 'ISS-003');
    expect(saved.text('[role="status"]')).toBe('Загружаем заявки…');
    await saved.fail('ISS-001', 503);
    await saved.ready('ISS-002');
    await saved.fail('ISS-003', 503);
    expect(saved.text('[role="status"]')).toBe('Не загрузились заявки: 2');

    await saved.press('.retry-all');
    expect(saved.waiting()).toEqual(['ISS-001', 'ISS-003']);
    await saved.ready('ISS-001', 'ISS-003');
    expect(saved.text('[role="status"]')).toBe('Все заявки загружены');
  });

  it('ответ незнакомого вида — отказ без повтора', async () => {
    const saved = await open('ISS-001');
    await saved.send('ISS-001', { ...issue('ISS-001'), status: 'NEW' });
    expect(saved.text('.failed')).toContain('в незнакомом виде');
    expect(saved.page.querySelector('.retry, .retry-all')).toBeNull();
  });

  it('убирает из избранного только удалённые', async () => {
    const saved = await open('ISS-001', 'ISS-002', 'ISS-003');
    await saved.fail('ISS-001', 404);
    await saved.fail('ISS-002', 503);
    await saved.fail('ISS-003', 404);
    await saved.press('.clean');
    expect(JSON.parse(localStorage.getItem('saved-issues')!)).toEqual(['ISS-002']);
  });

  it('axe не находит нарушений, пока идёт загрузка и после неё', async () => {
    const saved = await open('ISS-001', 'ISS-002', 'ISS-003');
    await saved.fail('ISS-001', 503);
    expect(await audit(saved.page)).toEqual([]);

    await saved.ready('ISS-002', 'ISS-003');
    expect(await audit(saved.page)).toEqual([]);
  });
});
