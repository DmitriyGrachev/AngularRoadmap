import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeEventSource } from '../testing/fake-event-source';
import { IVAN, OLGA, signedIn } from '../testing/signed-in';
import { routes } from './app.routes';
import { audit } from './audit';

type Person = typeof OLGA | typeof IVAN;
const urlOf = (id: string) => `/api/issues/${id}/comments`, COMMENTS = urlOf('ISS-003');
const issue = (id: string) => ({ id, title: `Заявка ${id}`, description: '', status: 'OPEN', priority: 'LOW', createdAt: '2026-10-01T08:00:00Z', version: 4 });
const said = (id: number, { login, name }: Person, text: string) => ({ id, author: { login, name }, text, createdAt: '2026-12-01T08:00:00Z' });

/** Заявка открыта, сервером управляет тест. */
async function open(user: Person, ...comments: ReturnType<typeof said>[]) {
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), signedIn(user), provideHttpClientTesting()] });
  const harness = await RouterTestingHarness.create(), http = TestBed.inject(HttpTestingController), stable = () => harness.fixture.whenStable();
  const find = <T extends HTMLElement>(selector: string) => harness.routeNativeElement!.querySelector<T>(selector)!;
  /** Чтения по событиям уходят не сразу. */
  const request = (method: string, url: string) => vi.waitFor(() => {
    const found = http.match(request => request.method === method && request.url === url).filter(({ cancelled }) => !cancelled).at(-1);
    if (!found) throw new Error(`Нет запроса ${method} ${url}.`);
    return found;
  }, { timeout: 2000 });
  const reply = async (method: string, url: string, body: object | null, status = 200) => { (await request(method, url)).flush(body, { status, statusText: 'Ответ' }); await stable(); };
  const visit = async (id: string, ...list: object[]) => {
    await harness.navigateByUrl(`/issues/${id}`);
    await reply('GET', `/api/issues/${id}`, issue(id));
    await reply('GET', urlOf(id), { items: list });
  };
  await visit('ISS-003', ...comments);
  return {
    find, reply, request, stable, visit,
    page: () => harness.routeNativeElement!,
    texts: () => [...harness.routeNativeElement!.querySelectorAll('.comment-text')].map(({ textContent }) => textContent),
    sent: () => http.match(({ method }) => method === 'POST').length,
    field: () => find<HTMLTextAreaElement>('[name=comment]'),
    async write(text: string) { const field = find<HTMLTextAreaElement>('[name=comment]'); field.value = text; field.dispatchEvent(new Event('input', { bubbles: true })); await stable(); },
    async send() { find<HTMLFormElement>('.comment-form').requestSubmit(); await stable(); },
    async event() { const source = FakeEventSource.all.at(-1)!; if (source.readyState !== FakeEventSource.OPEN) source.accept(); source.send('issue', { kind: 'changed', id: 'ISS-003' }); await stable(); },
  };
}

describe('Комментарии', () => {
  beforeEach(() => { FakeEventSource.all = []; localStorage.clear(); vi.stubGlobal('confirm', () => true); });
  afterEach(() => localStorage.clear());

  it('ставит записанный комментарий в конец и освобождает поле', async () => {
    const card = await open(OLGA, said(1, IVAN, 'Вижу то же.'));
    await card.write('  Проверю вечером. ');
    await card.send();
    const post = await card.request('POST', COMMENTS);
    expect(post.request.body).toEqual({ text: 'Проверю вечером.' });

    post.flush(said(2, OLGA, 'Проверю вечером.'));
    await card.stable();
    expect(card.texts()).toEqual(['Вижу то же.', 'Проверю вечером.']);
    expect(card.field().value).toBe('');
  });

  it('пустой не отправляет', async () => {
    const card = await open(OLGA);
    await card.write('  \n ');
    await card.send();
    expect(card.sent()).toBe(0);
    expect(card.find('.comment-form .field-error').textContent).not.toBe('');
  });

  it('после отказа оставляет текст в поле', async () => {
    const card = await open(OLGA);
    await card.write('Спорный текст');
    await card.send();
    await card.reply('POST', COMMENTS, { type: 'urn:tracker:forbidden', detail: 'Недостаточно прав.' }, 403);
    expect(card.field().value).toBe('Спорный текст');
    expect(card.find('.comment-form .problem').textContent).toContain('Недостаточно прав.');
  });

  it('повторяет потерянный запрос с тем же ключом', async () => {
    const card = await open(OLGA);
    await card.write('Ответ потерян');
    await card.send();
    const first = await card.request('POST', COMMENTS);
    first.error(new ProgressEvent('error'));
    await card.stable();
    await card.send();
    const second = await card.request('POST', COMMENTS);
    expect(second.request.headers.get('Idempotency-Key')).toBe(first.request.headers.get('Idempotency-Key'));
  });

  it('показывает свой один раз, даже если событие пришло раньше ответа', async () => {
    const card = await open(OLGA), mine = said(1, OLGA, 'Моё');
    await card.write('Моё');
    await card.send();
    const post = await card.request('POST', COMMENTS);
    await card.event();
    await card.reply('GET', COMMENTS, { items: [mine] });
    post.flush(mine);
    await card.stable();
    expect(card.texts()).toEqual(['Моё']);
  });

  it('чужой комментарий не мешает печатать', async () => {
    const card = await open(OLGA), field = card.field();
    field.focus();
    await card.write('Печатаю своё');
    await card.event();
    await card.reply('GET', COMMENTS, { items: [said(1, IVAN, 'Уже чиню.')] });
    expect(card.texts()).toEqual(['Уже чиню.']);
    expect(card.field().value).toBe('Печатаю своё');
    expect(document.activeElement).toBe(card.field());
    expect(card.field()).toBe(field);
  });

  it('хранит черновик каждой заявки отдельно', async () => {
    const card = await open(OLGA);
    await card.write('О третьей');
    await card.visit('ISS-004');
    expect(card.field().value).toBe('');
    await card.visit('ISS-003');
    expect(card.field().value).toBe('О третьей');
  });

  it('сотруднику предлагает удалить только свой', async () => {
    const card = await open(IVAN, said(1, OLGA, 'От Ольги'), said(2, IVAN, 'От Ивана'));
    const withButton = [...card.page().querySelectorAll('.comment')].filter(comment => comment.querySelector('.remove-comment'));
    expect(withButton.map(comment => comment.querySelector('.comment-text')!.textContent)).toEqual(['От Ивана']);
  });

  it('удалённый исчезает вместе с кнопкой, а фокус остаётся в разделе', async () => {
    const card = await open(OLGA, said(1, IVAN, 'Лишний')), button = card.find('.remove-comment');
    button.focus();
    button.click();
    await card.stable();
    await card.reply('DELETE', `${COMMENTS}/1`, null, 204);
    expect(card.texts()).toEqual([]);
    expect(card.find('.comments').contains(document.activeElement)).toBe(true);
  });

  it('axe не находит нарушений ни в списке, ни в ошибке', async () => {
    const card = await open(OLGA, said(1, IVAN, 'Вижу то же.'));
    await card.send();
    expect(await audit(card.page())).toEqual([]);
  });
});
