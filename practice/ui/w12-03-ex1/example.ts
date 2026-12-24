import { Component, effect, viewChild } from '@angular/core';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';

interface Person {
  name: string;
  hours: number;
}

@Component({
  selector: 'table-probe',
  imports: [MatSortModule, MatTableModule],
  template: `
    <table mat-table [dataSource]="source" matSort>
      <ng-container matColumnDef="name">
        <th mat-header-cell *matHeaderCellDef mat-sort-header>Фамилия</th>
        <td mat-cell *matCellDef="let person">{{ person.name }}</td>
      </ng-container>
      <ng-container matColumnDef="hours">
        <th mat-header-cell *matHeaderCellDef mat-sort-header>Часы</th>
        <td mat-cell *matCellDef="let person">{{ person.hours }}</td>
      </ng-container>

      <tr mat-header-row *matHeaderRowDef="columns"></tr>
      <tr mat-row *matRowDef="let person; columns: columns"></tr>
    </table>
  `,
})
export class TableProbe {
  protected readonly columns = ['name', 'hours'];
  /** Хранит все строки сразу и сортирует их сам. */
  protected readonly source = new MatTableDataSource<Person>([
    { name: 'Климова', hours: 12 },
    { name: 'Ёлкин', hours: 5 },
    { name: 'Абрамов', hours: 40 },
    { name: 'де Вильде', hours: 7 },
  ]);
  private readonly sort = viewChild.required(MatSort);

  constructor() {
    effect(() => (this.source.sort = this.sort()));
  }
}
