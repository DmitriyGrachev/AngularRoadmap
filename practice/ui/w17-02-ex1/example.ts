// Готовый файл: отказ пришёл, когда строки уже другие.
import { Component, signal } from '@angular/core';

interface Row { readonly name: string }
const ROWS: readonly Row[] = [{ name: 'Монитор' }, { name: 'Кабель' }, { name: 'Мышь' }, { name: 'Стул' }];

@Component({
  selector: 'late-refusal',
  template: `
    <p><button type="button" class="send" (click)="send()">Отправить</button> {{ state() }}</p>
    <ul>
      @for (row of rows(); track row) {
        <li>
          {{ row.name }} <button type="button" (click)="remove(row)">Убрать</button>
          @if (byIndex() === $index) { <span class="by-index">← по номеру</span> }
          @if (byRow() === row) { <span class="by-row">← по запомненной строке</span> }
        </li>
      }
    </ul>
  `,
})
export class LateRefusal {
  protected readonly rows = signal(ROWS);
  protected readonly state = signal('');
  protected readonly byIndex = signal<number | null>(null);
  protected readonly byRow = signal<Row | null>(null);

  /** Через четыре секунды придёт отказ: «items[1]: осталось только 10». */
  protected send(): void {
    const sent = this.rows();
    this.byIndex.set(null);
    this.byRow.set(null);
    this.state.set('Ждём ответ…');
    setTimeout(() => {
      this.state.set('Отказ: items[1] — осталось только 10.');
      this.byIndex.set(1);
      this.byRow.set(sent[1] ?? null);
    }, 4000);
  }

  protected remove(row: Row): void {
    this.rows.update(rows => rows.filter(other => other !== row));
  }
}
