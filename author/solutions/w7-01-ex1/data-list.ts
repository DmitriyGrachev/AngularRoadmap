import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChild, input, TemplateRef } from '@angular/core';

/** Что родитель может прочитать в шаблоне строки. */
export interface RowContext<T> {
  $implicit: T;
  index: number;
}

@Component({
  selector: 'data-list',
  imports: [NgTemplateOutlet],
  template: `
    @if (items().length > 0) {
      <ul>
        @for (item of items(); track item.id) {
          <li><ng-container *ngTemplateOutlet="row(); context: { $implicit: item, index: $index }" /></li>
        }
      </ul>
    } @else if (empty(); as template) {
      <ng-container *ngTemplateOutlet="template" />
    } @else {
      <p class="empty">Пусто</p>
    }
  `,
})
export class DataList<T extends { id: string }> {
  readonly items = input.required<readonly T[]>();
  readonly row = contentChild.required<TemplateRef<RowContext<T>>>('row');
  readonly empty = contentChild<TemplateRef<void>>('empty');
}
