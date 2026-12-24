import { Component, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { explain } from './parts/explain';
import { Files } from './parts/files';
import { Notifications } from './parts/notifications';
import { saveFile } from './parts/save-file';

/** Отчёт для администратора. */
@Component({
  selector: 'report-block',
  template: `
    <h2>Отчёт</h2>
    <button type="button" class="report" [disabled]="pending()" (click)="load()">{{ pending() ? 'Готовим отчёт…' : 'Скачать отчёт по заявкам' }}</button>
  `,
})
export class ReportBlock {
  private readonly files = inject(Files);
  private readonly notifications = inject(Notifications);
  protected readonly pending = signal(false);

  protected load(): void {
    this.pending.set(true);
    this.files.download('/api/reports/issues.csv').pipe(finalize(() => this.pending.set(false))).subscribe({
      next: saveFile,
      error: (error: unknown) => this.notifications.say(`Отчёт не готов. ${explain(error)}`, 'problem'),
    });
  }
}
