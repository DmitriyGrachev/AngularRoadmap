import { Component, output, signal } from '@angular/core';
import type { StoredFile } from './models';

type State =
  | { kind: 'idle' }
  | { kind: 'sending'; name: string; percent: number }
  | { kind: 'failed'; message: string };

/** Почему файл не стоит отправлять. null — можно. */
export function problemWith(file: File): string | null {
  return null; // TODO: «Файл пустой.» и «Файл больше 5 МБ.»
}

@Component({
  selector: 'upload-file',
  template: `
    @let current = state();
    <label>Файл, не больше 5 МБ
      <input #picker type="file" [disabled]="current.kind === 'sending'" (change)="choose(picker)" />
    </label>
    @switch (current.kind) {
      @case ('sending') {
        <p class="sending">{{ current.percent < 100 ? 'Отправлено ' + current.percent + ' %' : 'Сервер сохраняет файл…' }}</p>
        <progress max="100" [value]="current.percent" [attr.aria-label]="'Отправка ' + current.name"></progress>
        <button type="button" class="cancel" (click)="cancel()">Отменить</button>
      }
      @case ('failed') { <p class="problem" role="alert">{{ current.message }}</p> }
    }
  `,
})
export class UploadFile {
  readonly uploaded = output<StoredFile>();
  protected readonly state = signal<State>({ kind: 'idle' });

  protected choose(picker: HTMLInputElement): void {
    // TODO: проверить, отправить, показать проценты, сообщить uploaded или причину отказа
  }

  protected cancel(): void {
    // TODO
  }
}
