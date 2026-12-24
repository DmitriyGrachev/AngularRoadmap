import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import type { Issue } from './issues';

@Component({
  selector: 'issue-page',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <h1>{{ issue().title }}</h1>
    <nav>
      <a routerLink="./" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Описание</a>
      <a routerLink="comments" routerLinkActive="active">Обсуждение</a>
    </nav>
    <router-outlet />
  `,
})
export class IssuePage {
  /** Приходит из resolve маршрута. */
  readonly issue = input.required<Issue>();
}
