import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Issue } from '../core/models';
import { QueueModule } from './queue.module';
import { QueueTableComponent } from './queue-table.component';

const issue = (id: string, status: Issue['status']): Issue => ({ id, title: `Заявка ${id}`, description: '', status, priority: 'LOW', createdAt: '2026-10-01T09:00:00Z' });

/** Рисует таблицу и собирает номера, о которых она сообщила. */
function open(...issues: Issue[]) {
  TestBed.configureTestingModule({ imports: [QueueModule] });
  const fixture = TestBed.createComponent(QueueTableComponent), taken: string[] = [], released: string[] = [];
  fixture.componentRef.setInput('issues', issues);
  fixture.componentInstance.take.subscribe(id => taken.push(id));
  fixture.componentInstance.release.subscribe(id => released.push(id));
  fixture.detectChanges();
  const buttons: HTMLButtonElement[] = [...fixture.nativeElement.querySelectorAll('button')];
  return { taken, released, buttons, rows: [...fixture.nativeElement.querySelectorAll('tbody tr')] as HTMLTableRowElement[] };
}

describe('QueueTableComponent', () => {
  it('предлагает действие по статусу заявки', () => {
    const { rows } = open(issue('ISS-001', 'OPEN'), issue('ISS-002', 'IN_PROGRESS'), issue('ISS-003', 'DONE'));

    expect(rows.map(row => row.querySelector('button')?.textContent ?? '')).toEqual(['Взять', 'Вернуть', '']);
  });

  it('сообщает номер той заявки, где нажали', () => {
    const { buttons, taken, released } = open(issue('ISS-001', 'OPEN'), issue('ISS-002', 'OPEN'), issue('ISS-003', 'IN_PROGRESS'));

    buttons[1].click();
    buttons[2].click();

    expect([taken, released]).toEqual([['ISS-002'], ['ISS-003']]);
  });
});
