import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueueQuery } from '../core/models';
import { QueueFilterComponent } from './queue-filter.component';
import { QueueModule } from './queue.module';

describe('QueueFilterComponent', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  /** Рисует отбор и собирает всё, что он отдаёт странице. */
  async function open(query: QueueQuery) {
    TestBed.configureTestingModule({ imports: [QueueModule] });
    const fixture = TestBed.createComponent(QueueFilterComponent), changes: Partial<QueueQuery>[] = [];
    fixture.componentRef.setInput('query', query);
    fixture.componentInstance.changed.subscribe(change => changes.push(change));
    fixture.detectChanges();
    await fixture.whenStable(); // ngModel подключается к полю не сразу
    const enter = (selector: string, value: string, event: string) => {
      const field = fixture.nativeElement.querySelector(selector);
      field.value = value;
      field.dispatchEvent(new Event(event));
    };
    return { changes, enter };
  }

  it('отдаёт поиск один раз, когда человек перестал печатать', async () => {
    const { changes, enter } = await open({ status: '', q: '', page: 0 });

    enter('input', 'п', 'input');
    vi.advanceTimersByTime(200);
    enter('input', 'па', 'input');
    vi.advanceTimersByTime(299);
    expect(changes).toEqual([]);

    vi.advanceTimersByTime(1);
    expect(changes).toEqual([{ q: 'па' }]);
  });

  it('отдаёт статус сразу', async () => {
    const { changes, enter } = await open({ status: '', q: '', page: 0 });

    enter('select', 'DONE', 'change');

    expect(changes).toEqual([{ status: 'DONE' }]);
  });
});
