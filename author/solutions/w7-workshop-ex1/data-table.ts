import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, signal } from '@angular/core';
import { CellFor } from './markers';

export interface Column<T> {
  key: string;
  title: string;
  /** Что показать и по чему сортировать. Без value колонка не сортируется, её вид задаёт образец cellFor. */
  value?: (row: T) => string | number;
}

const compare = (a: string | number, b: string | number): number =>
  typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'ru');

/** Таблица для любых строк с id. */
@Component({
  selector: 'data-table',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table>
      <thead>
        <tr>
          @for (column of columns(); track column.key) {
            <th scope="col" [attr.aria-sort]="column.value ? directionOf(column.key) : null">
              @if (column.value) {
                <button type="button" (click)="toggle(column.key)">{{ column.title }}</button>
              } @else {
                {{ column.title }}
              }
            </th>
          }
        </tr>
      </thead>
      <tbody>
        @for (row of sorted(); track row.id) {
          <tr>
            @for (column of columns(); track column.key) {
              <td>
                @if (templates().get(column.key); as template) {
                  <ng-container *ngTemplateOutlet="template; context: { $implicit: row }" />
                } @else {
                  {{ column.value?.(row) }}
                }
              </td>
            }
          </tr>
        } @empty {
          <tr><td class="empty" [attr.colspan]="columns().length">Нет данных</td></tr>
        }
      </tbody>
    </table>
  `,
})
export class DataTable<T extends { id: string }> {
  readonly rows = input.required<readonly T[]>();
  readonly columns = input.required<readonly Column<T>[]>();

  private readonly cells = contentChildren(CellFor);
  private readonly order = signal<{ key: string; direction: 'ascending' | 'descending' } | null>(null);

  protected readonly templates = computed(() => new Map(this.cells().map(cell => [cell.cellFor(), cell.template] as const)));
  protected readonly sorted = computed(() => {
    const order = this.order(), value = this.columns().find(column => column.key === order?.key)?.value;
    if (!order || !value) return this.rows();
    const sign = order.direction === 'ascending' ? 1 : -1;
    return [...this.rows()].sort((a, b) => sign * compare(value(a), value(b)));
  });

  protected directionOf(key: string): 'ascending' | 'descending' | 'none' {
    const order = this.order();
    return order?.key === key ? order.direction : 'none';
  }

  /** По возрастанию → по убыванию → исходный порядок. */
  protected toggle(key: string): void {
    const direction = this.directionOf(key);
    this.order.set(direction === 'none' ? { key, direction: 'ascending' } : direction === 'ascending' ? { key, direction: 'descending' } : null);
  }
}
