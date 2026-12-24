import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'restart-dialog',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Перезапустить {{ service }}?</h2>
    <mat-dialog-content>Очередь заданий сохранится.</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton mat-dialog-close>Отмена</button>
      <button matButton="filled" [mat-dialog-close]="true">Перезапустить</button>
    </mat-dialog-actions>
  `,
})
export class RestartDialog {
  protected readonly service = inject<string>(MAT_DIALOG_DATA);
}

@Component({
  selector: 'dialog-probe',
  imports: [MatButtonModule],
  template: `
    <button matButton="outlined" type="button" (click)="ask()">Спросить</button>
    <button matButton="outlined" type="button" (click)="tell()">Сообщить</button>
    <pre class="preview-log">{{ log().join('\\n') || 'Пока ничего не произошло.' }}</pre>
  `,
  styles: `button { margin-right: 8px; }`,
})
export class DialogProbe {
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  protected readonly log = signal<readonly string[]>([]);

  protected ask(): void {
    // Компонент окна, тип данных, тип ответа.
    const ref = this.dialog.open<RestartDialog, string, boolean>(RestartDialog, { data: 'службу печати' });
    ref.afterClosed().subscribe(answer => this.add(`afterClosed: ${answer}`));
  }

  protected tell(): void {
    const ref = this.snack.open('Настройки сохранены', 'Отменить', { duration: 5000 });
    ref.onAction().subscribe(() => this.add('onAction'));
    ref.afterDismissed().subscribe(({ dismissedByAction }) => this.add(`afterDismissed: по кнопке — ${dismissedByAction}`));
  }

  private add(line: string): void {
    this.log.update(lines => [...lines, line]);
  }
}
