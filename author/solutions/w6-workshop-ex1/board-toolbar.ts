import { Component, computed, input, model } from '@angular/core';
import { PRIORITIES, PRIORITY_LABELS, type Priority } from './issues';

@Component({
  selector: 'board-toolbar',
  template: `
    <label>Поиск <input #field type="search" [value]="query()" (input)="query.set(field.value)" (keydown.escape)="query.set('')"></label>
    <label>Срочность
      <select #select [value]="priority()" (change)="choose(select.value)">
        <option value="ALL">Любая</option>
        @for (item of priorities; track item) {
          <option [value]="item">{{ labels[item] }}</option>
        }
      </select>
    </label>
    <p class="found" role="status">Найдено: {{ found() }}</p>
    @if (active()) {
      <button type="button" class="reset" (click)="reset(); field.focus()">Сбросить</button>
    }
  `,
})
export class BoardToolbar {
  readonly query = model('');
  readonly priority = model<Priority | 'ALL'>('ALL');
  readonly found = input.required<number>();

  readonly priorities = PRIORITIES;
  readonly labels = PRIORITY_LABELS;
  readonly active = computed(() => this.query().trim() !== '' || this.priority() !== 'ALL');

  choose(value: string): void {
    this.priority.set(PRIORITIES.find(item => item === value) ?? 'ALL');
  }

  reset(): void {
    this.query.set('');
    this.priority.set('ALL');
  }
}
