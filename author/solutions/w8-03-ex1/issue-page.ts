import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IssueStore } from './issue-store';
import { STATUS_LABELS } from './issues';

@Component({
  selector: 'issue-page',
  imports: [RouterLink],
  template: `
    <a class="back" routerLink="/issues" queryParamsHandling="preserve">← К списку</a>
    @if (issue(); as current) {
      <h1>{{ current.title }}</h1>
      <p>{{ current.id }} · {{ labels[current.status] }}</p>
      @if (next(); as following) {
        <a class="next" [routerLink]="['/issues', following.id]" queryParamsHandling="preserve">Следующая →</a>
      }
    } @else {
      <h1>Заявка {{ id() }} не найдена</h1>
    }
  `,
})
export class IssuePage {
  /** Часть адреса «:id». */
  readonly id = input.required<string>();

  protected readonly labels = STATUS_LABELS;
  private readonly issues = inject(IssueStore).issues;
  private readonly place = computed(() => this.issues().findIndex(issue => issue.id === this.id()));
  protected readonly issue = computed(() => this.issues()[this.place()]);
  protected readonly next = computed(() => this.issues()[this.place() + 1]);
}
