import { Component, model, output } from '@angular/core';

@Component({
  selector: 'search-box',
  template: `
    <input #field type="search" aria-label="Поиск" [value]="text()"
           (input)="text.set(field.value)"
           (keydown.enter)="submitted.emit(text().trim())"
           (keydown.escape)="text.set('')">
    @if (text()) {
      <button type="button" class="clear" aria-label="Очистить поиск" (click)="text.set(''); field.focus()">×</button>
    }
  `,
})
export class SearchBox {
  readonly text = model('');
  readonly submitted = output<string>();
}
