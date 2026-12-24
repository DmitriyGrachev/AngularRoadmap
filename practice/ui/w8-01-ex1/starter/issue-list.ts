import { Component, signal } from '@angular/core';
import { ISSUES, STATUS_LABELS } from './issues';

// Сейчас у списка своя копия заявок и свой выбор. Замените их общим сервисом.
@Component({
  selector: 'issue-list',
  template: `
    <ul>
      @for (issue of issues(); track issue.id) {
        <li><button type="button" [attr.aria-pressed]="issue.id === selectedId()" (click)="selectedId.set(issue.id)">{{ issue.title }} · {{ labels[issue.status] }}</button></li>
      }
    </ul>
  `,
})
export class IssueList {
  protected readonly labels = STATUS_LABELS;
  protected readonly issues = signal(ISSUES);
  protected readonly selectedId = signal<string | null>(null);
}
