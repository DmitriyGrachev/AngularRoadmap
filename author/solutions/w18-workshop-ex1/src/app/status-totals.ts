import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IssueService } from './issue.service';
import { type IssueStatus, STATUS_LABELS, STATUSES } from './models';

/** Сколько заявок в каждом статусе. Ссылка отбирает их, не трогая поиск и порядок. */
@Component({
  selector: 'app-status-totals',
  imports: [RouterLink],
  template: `
    <nav class="totals" aria-label="Заявки по статусам">
      @for (item of items(); track item.status) {
        <a routerLink="." [queryParams]="{ status: item.status, page: null }" queryParamsHandling="merge" [attr.aria-current]="item.status === current() ? 'true' : null">
          {{ item.label }} <b>{{ item.count ?? '—' }}</b>
        </a>
      }
    </nav>
  `,
})
export class StatusTotals {
  readonly current = input.required<IssueStatus | null>();
  private readonly summary = inject(IssueService).summary;

  protected readonly items = computed(() => {
    const summary = this.summary();
    return [
      { status: null, label: 'Все', count: summary && STATUSES.reduce((sum, status) => sum + summary[status], 0) },
      ...STATUSES.map(status => ({ status, label: STATUS_LABELS[status], count: summary && summary[status] })),
    ];
  });
}
