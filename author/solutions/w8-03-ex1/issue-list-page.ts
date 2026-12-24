import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IssueStore } from './issue-store';
import { STATUS_LABELS, STATUSES, type Status } from './issues';

@Component({
  selector: 'issue-list-page',
  imports: [RouterLink],
  template: `
    <h1>Заявки</h1>
    <label>Статус
      <select #select (change)="choose(select.value)">
        <option value="ALL">Любой</option>
        @for (item of statuses; track item) {
          <option [value]="item" [selected]="item === filter()">{{ labels[item] }}</option>
        }
      </select>
    </label>
    <ul>
      @for (issue of visible(); track issue.id) {
        <li><a [routerLink]="['/issues', issue.id]" queryParamsHandling="preserve">{{ issue.title }}</a></li>
      } @empty {
        <li>Ничего не найдено</li>
      }
    </ul>
  `,
})
export class IssueListPage {
  /** Часть адреса ?status=… Там может оказаться что угодно. */
  readonly status = input<string>();

  protected readonly labels = STATUS_LABELS;
  protected readonly statuses = STATUSES;
  private readonly store = inject(IssueStore);
  private readonly router = inject(Router);

  protected readonly filter = computed<Status | 'ALL'>(() => STATUSES.find(item => item === this.status()) ?? 'ALL');
  protected readonly visible = computed(() => {
    const filter = this.filter();
    return this.store.issues().filter(issue => filter === 'ALL' || issue.status === filter);
  });

  protected choose(value: string): void {
    this.router.navigate([], { queryParams: { status: value === 'ALL' ? null : value } });
  }
}
