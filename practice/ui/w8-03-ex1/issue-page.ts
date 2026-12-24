import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { IssueStore } from './issue-store';
import { STATUS_LABELS } from './issues';

// Сейчас id прочитан один раз. Замените его входом и обработайте неизвестную заявку.
@Component({
  selector: 'issue-page',
  template: `
    @if (issue) {
      <h1>{{ issue.title }}</h1>
      <p>{{ issue.id }} · {{ labels[issue.status] }}</p>
    }
  `,
})
export class IssuePage {
  protected readonly labels = STATUS_LABELS;
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly issue = inject(IssueStore).issues().find(item => item.id === this.id);
}
