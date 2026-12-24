import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface Column<T> {
  key: string;
  title: string;
  /** Что показать и по чему сортировать. Без value колонка не сортируется, её вид задаёт образец cellFor. */
  value?: (row: T) => string | number;
}

/** Таблица для любых строк с id. */
@Component({
  selector: 'data-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `TODO: таблица`,
})
export class DataTable<T extends { id: string }> {
  readonly rows = input.required<readonly T[]>();
  readonly columns = input.required<readonly Column<T>[]>();
}
