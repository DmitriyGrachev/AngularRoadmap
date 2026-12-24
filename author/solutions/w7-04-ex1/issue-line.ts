import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import type { Issue } from './issues';
import { PluralPipe } from './plural-pipe';
import { TimeAgoPipe } from './time-ago-pipe';

@Component({
  selector: 'issue-line',
  imports: [DatePipe, DecimalPipe, PluralPipe, TimeAgoPipe],
  host: { '[class.urgent]': 'issue().urgent' },
  template: `
    <h3>{{ issue().title }}</h3>
    <p>
      <time [title]="issue().createdAt | date:'d MMMM y, HH:mm'">{{ issue().createdAt | timeAgo:now() }}</time>
      · <span class="comments">{{ issue().comments | plural:'комментарий':'комментария':'комментариев' }}</span>
      · <span class="hours">{{ issue().hours | number:'1.1-1' }} ч</span>
    </p>
  `,
  styleUrl: './issue-line.scss',
})
export class IssueLine {
  readonly issue = input.required<Issue>();
  readonly now = input.required<number>();
}
