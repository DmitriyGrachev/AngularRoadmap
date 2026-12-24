import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { MessageService } from '../core/message.service';
import { Issue, QueueState } from '../core/models';
import { QueueStoreService } from './queue-store.service';

const issue = (id: string, status: Issue['status'] = 'OPEN'): Issue => ({ id, title: `Заявка ${id}`, description: '', status, priority: 'LOW', createdAt: '2026-10-01T09:00:00Z' });

/** Хранилище, его последнее состояние и сервер, который отвечает по команде теста. */
function open() {
  TestBed.configureTestingModule({ imports: [HttpClientTestingModule], providers: [QueueStoreService] });
  const store = TestBed.inject(QueueStoreService), http = TestBed.inject(HttpTestingController);
  const seen = { message: '' } as { message: string; state: QueueState };
  store.state$.subscribe(state => (seen.state = state));
  TestBed.inject(MessageService).text$.subscribe(text => (seen.message = text));
  const list = () => http.expectOne(request => request.url === '/api/issues');
  return { store, http, seen, list, loaded: (...items: Issue[]) => { store.load(); list().flush({ items, total: items.length }); } };
}

describe('QueueStoreService', () => {
  it('меняет в запросе названное и оставляет остальное', () => {
    const { store, list } = open();
    store.load({ status: 'OPEN', q: 'пароль' });
    list();

    store.load({ page: 2 });

    const { params } = list().request;
    expect([params.get('status'), params.get('q'), params.get('page')]).toEqual(['OPEN', 'пароль', '2']);
  });

  it('отменяет прежний запрос списка', () => {
    const { store, list } = open();
    store.load({ q: 'п' });
    const previous = list();

    store.load({ q: 'па' });

    expect(previous.cancelled).toBe(true);
  });

  it('сообщает об отказе загрузки и перестаёт ждать', () => {
    const { store, list, seen } = open();
    store.load();
    expect(seen.state.loading).toBe(true);

    list().flush(null, { status: 500, statusText: 'Error' });

    expect(seen.state).toMatchObject({ failed: true, loading: false, items: [] });
  });

  it('после «Взять» отдаёт новый список с заявкой из ответа', () => {
    const { store, http, seen, loaded } = open();
    loaded(issue('ISS-001'), issue('ISS-002'));
    const before = seen.state.items;

    store.take('ISS-002');
    const request = http.expectOne('/api/issues/ISS-002');
    expect([request.request.method, request.request.body]).toEqual(['PATCH', { status: 'IN_PROGRESS' }]);
    request.flush(issue('ISS-002', 'IN_PROGRESS'));

    expect(seen.state.items.map(item => item.status)).toEqual(['OPEN', 'IN_PROGRESS']);
    expect(seen.state.items).not.toBe(before); // иначе таблица с OnPush не перерисуется
  });

  it('после отказа «Взять» оставляет список и говорит об этом', () => {
    const { store, http, seen, loaded } = open();
    loaded(issue('ISS-001'));

    store.take('ISS-001');
    http.expectOne('/api/issues/ISS-001').flush(null, { status: 500, statusText: 'Error' });

    expect(seen.state.items[0].status).toBe('OPEN');
    expect(seen.message).toContain('ISS-001: не получилось');
  });
});
