import { Component, inject, signal } from '@angular/core';
import { IssueApi } from './issue-api';
import type { SearchState } from './search';

@Component({
  selector: 'search-page',
  template: `
    <h2>Поиск заявок</h2>
    <label>Номер или название <input #field type="search" name="q" [value]="text()" (input)="text.set(field.value)" /></label>

    @let current = state();
    @switch (current.kind) {
      @case ('idle') { <p class="hint">Введите хотя бы два знака.</p> }
      @case ('loading') { <p class="loading" role="status">Ищем…</p> }
      @case ('failed') { <p class="failed" role="alert">{{ current.message }}</p> }
      @case ('ready') {
        <p class="total">Найдено: {{ current.value.total }}</p>
        <ul>
          @for (issue of current.value.items; track issue.id) { <li class="issue">{{ issue.title }}</li> }
        </ul>
      }
    }
  `,
})
export class SearchPage {
  private readonly api = inject(IssueApi);
  protected readonly text = signal('');

  // TODO: состояние получите из searchStates: signal text → Observable → signal state
  protected readonly state = signal<SearchState>({ kind: 'idle' });
}
