import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IssueStore } from './issue-store';
import { STATUS_LABELS, STATUSES } from './issues';

// Сейчас фильтр живёт в памяти: после F5 он пропадает, а ссылку с ним не отправить.
@Component({
  selector: 'issue-list-page',
  template: `
    <h1>Заявки</h1>
    <label>Статус
      <select #select [value]="status()" (change)="status.set(select.value)">
        <option value="ALL">Любой</option>
        @for (item of statuses; track item) {
          <option [value]="item">{{ labels[item] }}</option>
        }
      </select>
    </label>
    <ul>
      @for (issue of visible(); track issue.id) {
        <li><button type="button" (click)="open(issue.id)">{{ issue.title }}</button></li>
      } @empty {
        <li>Ничего не найдено</li>
      }
    </ul>
  `,
})
export class IssueListPage {
  protected readonly labels = STATUS_LABELS;
  protected readonly statuses = STATUSES;
  protected readonly status = signal('ALL');
  private readonly store = inject(IssueStore);
  private readonly router = inject(Router);

  protected readonly visible = computed(() => this.store.issues().filter(issue => this.status() === 'ALL' || issue.status === this.status()));

  protected open(id: string): void {
    this.router.navigate(['/issues', id]);
  }
}
