import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { IssueApiService } from '../core/issue-api.service';
import { IssueStatus } from '../core/models';
import { StatusNamePipe } from '../shared/status-name.pipe';

@Component({
  selector: 'app-summary',
  imports: [StatusNamePipe],
  template: `
    <h1>Сводка</h1>
    @if (!rows().length) { <p>Загружаем…</p> }
    <ul class="summary">
      @for (row of rows(); track row.status) {
        <li><span>{{ row.status | statusName }}</span> <b>{{ row.count }}</b></li>
      }
    </ul>
  `,
})
export class SummaryComponent {
  protected readonly rows = toSignal(
    inject(IssueApiService).summary().pipe(
      map(summary => (Object.keys(summary) as IssueStatus[]).map(status => ({ status, count: summary[status] }))),
    ),
    { initialValue: [] },
  );
}
