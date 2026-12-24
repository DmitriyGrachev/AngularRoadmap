import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { type IssueQuery, type IssueSort, selectIssues } from './issue-query';
import { IssueService } from './issue.service';
import { PRIORITIES, PRIORITY_LABELS, STATUS_LABELS, STATUSES } from './models';
import { PluralPipe } from './plural-pipe';

const SORT_LABELS: Record<IssueSort, string> = { new: 'Сначала новые', title: 'По названию', priority: 'По срочности' };
const SORTS = Object.keys(SORT_LABELS) as IssueSort[];

@Component({
  selector: 'app-issues-list',
  imports: [DatePipe, PluralPipe, RouterLink],
  templateUrl: './issues-list.html',
})
export class IssuesList {
  /** Из адреса: /issues?status=OPEN&priority=HIGH&q=письмо&sort=title. Там может быть что угодно. */
  readonly status = input<string>();
  readonly priority = input<string>();
  readonly q = input<string>();
  readonly sort = input<string>();

  protected readonly statuses = STATUSES;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly priorities = PRIORITIES;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly sorts = SORTS;
  protected readonly sortLabels = SORT_LABELS;
  private readonly service = inject(IssueService);
  private readonly router = inject(Router);

  /** Неизвестные значения адреса здесь превращаются в «любой». */
  protected readonly query = computed<IssueQuery>(() => ({
    status: STATUSES.find(status => status === this.status()) ?? null,
    priority: PRIORITIES.find(priority => priority === this.priority()) ?? null,
    q: this.q() ?? '',
    sort: SORTS.find(sort => sort === this.sort()) ?? 'new',
  }));
  protected readonly found = computed(() => selectIssues(this.service.issues(), this.query()));

  /** null убирает параметр. Поиск не добавляет запись в историю на каждую букву. */
  protected change(queryParams: Record<string, string | null>, replaceUrl = false): void {
    this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl });
  }

  protected reset(): void {
    this.router.navigate([], { queryParams: {} });
  }
}
