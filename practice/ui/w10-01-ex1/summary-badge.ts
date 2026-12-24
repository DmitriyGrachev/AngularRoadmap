// Готовый файл: числа из SummaryStore. На странице таких может быть несколько.
import { AsyncPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { SummaryStore } from './summary-store';

@Component({
  selector: 'summary-badge',
  imports: [AsyncPipe],
  template: `
    @if (store.summary$ | async; as current) {
      <p class="summary">
        @switch (current.kind) {
          @case ('loading') { Считаем… }
          @case ('failed') { Чисел нет: {{ current.message }} }
          @case ('ready') { Открыто {{ current.value.OPEN }}, в работе {{ current.value.IN_PROGRESS }}, закрыто {{ current.value.DONE }} }
        }
      </p>
    }
  `,
})
export class SummaryBadge {
  protected readonly store = inject(SummaryStore);
}
