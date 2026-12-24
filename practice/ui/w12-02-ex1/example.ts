import { Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'material-probe',
  imports: [MatButtonModule, MatCheckboxModule, MatIconModule, MatInputModule, ReactiveFormsModule],
  template: `
    <p><mat-checkbox [checked]="dark()" (change)="dark.set($event.checked)">Тёмная тема только здесь</mat-checkbox></p>

    <div class="probe" [style.color-scheme]="dark() ? 'dark' : 'light'">
      <p class="row">
        <button matButton type="button">Обычная</button>
        <button matButton="outlined" type="button">Второстепенная</button>
        <button matButton="tonal" type="button">Заметная</button>
        <button matButton="filled" type="button">Главная</button>
        <button matIconButton type="button" aria-label="Добавить"><mat-icon svgIcon="add" /></button>
      </p>

      <mat-form-field>
        <mat-label>Почта</mat-label>
        <input matInput type="email" [formControl]="email" />
        <mat-hint>Рабочая, а не личная</mat-hint>
        <mat-error>Похоже, это не адрес.</mat-error>
      </mat-form-field>
    </div>
  `,
  styles: `
    .probe { padding: 16px; border-radius: var(--mat-sys-corner-medium); background: var(--mat-sys-surface-container); color: var(--mat-sys-on-surface); }
    .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  `,
})
export class MaterialProbe {
  protected readonly dark = signal(false);
  protected readonly email = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] });
}
