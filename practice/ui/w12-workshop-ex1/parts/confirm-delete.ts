// Готовый файл: итог занятия w12-04.
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import type { Issue } from './models';

/** Окно «Удалить заявку?». Только спрашивает: удаляет страница. */
@Component({
  selector: 'confirm-delete',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Удалить {{ issue.id }}?</h2>
    <mat-dialog-content>«{{ issue.title }}» исчезнет у всех. Вернуть заявку будет нельзя.</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton cdkFocusInitial mat-dialog-close>Отмена</button>
      <button matButton="filled" [mat-dialog-close]="true">Удалить</button>
    </mat-dialog-actions>
  `,
})
export class ConfirmDelete {
  protected readonly issue = inject<Issue>(MAT_DIALOG_DATA);
}
