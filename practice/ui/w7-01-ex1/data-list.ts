import { Component, input } from '@angular/core';

@Component({
  selector: 'data-list',
  template: `
    <ul>
      @for (item of items(); track item.id) {
        <li>{{ item.id }}</li>
      }
    </ul>
  `,
})
export class DataList<T extends { id: string }> {
  readonly items = input.required<readonly T[]>();
  // TODO: шаблоны родителя #row и #empty через contentChild.
}
