import { Component, inject, input } from '@angular/core';
import { IssueAutosave } from './issue-autosave';
import { type Issue, STATUS_LABELS, STATUSES } from './models';

/** Статус прямо в строке списка. */
@Component({
  selector: 'app-quick-status',
  template: `
    <select #field class="quick-status" [attr.aria-label]="'Статус ' + issue().id" (change)="choose(field.value)">
      @for (status of statuses; track status) {
        <option [value]="status" [selected]="status === issue().status">{{ statusLabels[status] }}</option>
      }
    </select>
  `,
})
export class QuickStatus {
  readonly issue = input.required<Issue>();
  protected readonly statuses = STATUSES;
  protected readonly statusLabels = STATUS_LABELS;
  private readonly autosave = inject(IssueAutosave);

  protected choose(value: string): void {
    const status = STATUSES.find(status => status === value);
    if (status) this.autosave.change(this.issue().id, status);
  }
}
