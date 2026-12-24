import { Component, model, output } from '@angular/core';

@Component({
  selector: 'search-box',
  template: `<input type="search" aria-label="Поиск"> <!-- TODO: свяжите поле с text, добавьте Enter, Escape и кнопку -->`,
})
export class SearchBox {
  /** Двусторонняя связь: родитель пишет [(text)]="query". */
  readonly text = model('');
  /** Человек нажал Enter. */
  readonly submitted = output<string>();
}
