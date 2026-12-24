// Готовый файл: итог занятия w10-05.
import { Component, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Subscription } from 'rxjs';
import { explain } from './explain';
import { Files } from './files';
import { MAX_FILE_SIZE, type StoredFile } from './models';

type State =
  | { kind: 'idle' }
  | { kind: 'sending'; name: string; percent: number }
  | { kind: 'failed'; message: string };

/** Почему файл не стоит отправлять. null — можно. */
export function problemWith(file: File): string | null {
  if (file.size === 0) return 'Файл пустой.';
  if (file.size > MAX_FILE_SIZE) return 'Файл больше 5 МБ.';
  return null;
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
  private readonly files = inject(Files);
  private readonly destroyRef = inject(DestroyRef);
  private work?: Subscription;

  protected choose(picker: HTMLInputElement): void {
    const file = picker.files?.[0];
    // Поле очищаем сразу: иначе повторный выбор того же файла не вызовет change.
    picker.value = '';
    if (!file) return;
    const problem = problemWith(file);
    if (problem) { this.state.set({ kind: 'failed', message: problem }); return; }
    this.state.set({ kind: 'sending', name: file.name, percent: 0 });
    this.work = this.files.upload(file).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: step => {
        if (step.kind === 'progress') { this.state.set({ kind: 'sending', name: file.name, percent: step.percent }); return; }
        this.state.set({ kind: 'idle' });
        this.uploaded.emit(step.file);
      },
      error: (error: unknown) => this.state.set({ kind: 'failed', message: explain(error) }),
    });
  }

  protected cancel(): void {
    this.work?.unsubscribe();
    this.state.set({ kind: 'idle' });
  }
}
