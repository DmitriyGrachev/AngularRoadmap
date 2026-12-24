import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { IssueApi } from './issue-api';
import { type SearchState, searchStates } from './search';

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

  protected readonly state = toSignal<SearchState, SearchState>(
    searchStates(toObservable(this.text), q => this.api.list({ page: 0, q })),
    { initialValue: { kind: 'idle' } },
  );
}
