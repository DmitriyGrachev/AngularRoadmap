import { Component, inject, input } from '@angular/core';
import { AuditLog } from './audit-log';

// Сейчас все панели пишут в один общий журнал. У каждой должен быть свой.
@Component({
  selector: 'audit-panel',
  template: `
    <h3>{{ name() }}</h3>
    <button type="button" (click)="log.add(name() + ': отметка')">Отметить</button>
    <ol>
      @for (entry of log.entries(); track $index) {
        <li>{{ entry.text }}</li>
      }
    </ol>
  `,
})
export class AuditPanel {
  readonly name = input.required<string>();
  protected readonly log = inject(AuditLog);
}
