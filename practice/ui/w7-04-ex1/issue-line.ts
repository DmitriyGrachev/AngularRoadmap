import { Component, input } from '@angular/core';
import type { Issue } from './issues';

@Component({
  selector: 'issue-line',
  template: `
    <h3>{{ issue().title }}</h3>
    <p>{{ issue().createdAt }}, {{ issue().comments }}, {{ issue().hours }}</p>
  `,
  styleUrl: './issue-line.scss',
})
export class IssueLine {
  readonly issue = input.required<Issue>();
  readonly now = input.required<number>();
}
