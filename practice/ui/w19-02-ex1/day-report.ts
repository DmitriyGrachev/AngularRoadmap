// Готовый файл: сводка за месяц. Открывают её редко, а весит она много: внутри таблица и сортировка из Angular Material.
import { Component, computed, effect, input, viewChild } from '@angular/core';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import type { Entry } from './journal';

interface Line { readonly who: string; readonly total: number; readonly refused: number }

@Component({
  selector: 'day-report',
  imports: [MatTableModule, MatSortModule],
  template: `
    <table mat-table matSort [dataSource]="source" class="report" aria-label="Сводка за месяц">
      <ng-container matColumnDef="who"><th mat-header-cell mat-sort-header *matHeaderCellDef>Кто</th><td mat-cell *matCellDef="let line">{{ line.who }}</td></ng-container>
      <ng-container matColumnDef="total"><th mat-header-cell mat-sort-header *matHeaderCellDef>Действий за месяц</th><td mat-cell *matCellDef="let line">{{ line.total }}</td></ng-container>
      <ng-container matColumnDef="refused"><th mat-header-cell mat-sort-header *matHeaderCellDef>Отказов во входе</th><td mat-cell *matCellDef="let line">{{ line.refused }}</td></ng-container>
      <tr mat-header-row *matHeaderRowDef="columns"></tr>
      <tr mat-row *matRowDef="let line; columns: columns"></tr>
    </table>
  `,
  styles: `
    :host {
      display: block; margin-block: 18px;
      --mat-table-header-headline-font: inherit; --mat-table-header-headline-size: 1rem; --mat-table-header-container-height: 38px;
      --mat-table-row-item-label-text-font: inherit; --mat-table-row-item-label-text-size: 1rem; --mat-table-row-item-container-height: 34px;
    }
    .report { width: 100%; max-width: 620px; }
    th, td { text-align: left; border-bottom: 1px solid #dce3e6; }
  `,
})
export class DayReport {
  readonly entries = input.required<readonly Entry[]>();
  protected readonly columns = ['who', 'total', 'refused'];
  protected readonly source = new MatTableDataSource<Line>();
  private readonly sort = viewChild.required(MatSort);
  private readonly lines = computed((): Line[] => {
    const lines = new Map<string, Line>();
    for (const { who, action } of this.entries()) {
      const { total, refused } = lines.get(who) ?? { total: 0, refused: 0 };
      lines.set(who, { who, total: total + 1, refused: refused + (action === 'Отказ во входе' ? 1 : 0) });
    }
    return [...lines.values()];
  });

  constructor() {
    effect(() => { this.source.data = this.lines(); this.source.sort = this.sort(); });
  }
}
