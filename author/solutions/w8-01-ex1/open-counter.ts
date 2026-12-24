import { Component, inject } from '@angular/core';
import { IssueStore } from './issue-store';

@Component({
  selector: 'open-counter',
  template: `<p class="open">Открыто: {{ store.openCount() }}</p>`,
})
export class OpenCounter {
  protected readonly store = inject(IssueStore);
}
