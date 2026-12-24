// Готовый файл: итог занятия w12-03.
import { Injectable } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';

/** Русские подписи листалки. */
@Injectable()
export class RussianPaginator extends MatPaginatorIntl {
  override itemsPerPageLabel = 'На странице';
  override nextPageLabel = 'Следующая страница';
  override previousPageLabel = 'Предыдущая страница';

  /** «11–20 из 32». Последняя страница бывает неполной, пустой список — «0 из 0». */
  override getRangeLabel = (page: number, size: number, total: number): string => {
    const start = page * size;
    return start >= total ? `0 из ${total}` : `${start + 1}–${Math.min(start + size, total)} из ${total}`;
  };
}
