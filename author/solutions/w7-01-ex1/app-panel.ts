import { Component, model } from '@angular/core';

@Component({
  selector: 'app-panel',
  template: `
    <header>
      <ng-content select="[panel-title]"><h2>Без названия</h2></ng-content>
      <ng-content select="[panel-actions]" />
      <button type="button" class="toggle" [attr.aria-expanded]="!collapsed()" (click)="collapsed.set(!collapsed())">{{ collapsed() ? 'Развернуть' : 'Свернуть' }}</button>
    </header>
    @if (!collapsed()) {
      <div class="panel-body"><ng-content /></div>
    }
  `,
})
export class AppPanel {
  readonly collapsed = model(false);
}
