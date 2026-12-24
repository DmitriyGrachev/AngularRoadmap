import { Component } from '@angular/core';
import { AppHeader } from './app-header';
import { IssueSummary } from './issue-summary';

@Component({
  selector: 'app-root',
  imports: [AppHeader, IssueSummary],
  template: `
    <app-header />
    <main>
      <issue-summary />
    </main>
  `,
})
export class App {}
