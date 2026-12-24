// Готовый файл: список файлов и отчёт.
import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { explain } from './explain';
import { Files } from './files';
import { toLoadState } from './load-state';
import { saveFile } from './save-file';

@Component({
  selector: 'file-list',
  template: `
    @let current = state();
    @switch (current.kind) {
      @case ('loading') { <p>Загружаем список…</p> }
      @case ('failed') { <p class="problem" role="alert">{{ current.message }}</p> }
      @case ('ready') {
        <ul class="files">
          @for (file of current.value; track file.id) {
            <li><a [href]="'/api/files/' + file.id" download>{{ file.name }}</a> <span>{{ kilobytes(file.size) }} КБ</span>
              <button type="button" (click)="remove(file.id)">Удалить</button></li>
          } @empty { <li>Файлов пока нет</li> }
        </ul>
      }
    }
  `,
})
export class FileList {
  private readonly files = inject(Files);
  private readonly attempt = signal(0);
  protected readonly state = toSignal(toObservable(this.attempt).pipe(switchMap(() => toLoadState(this.files.list()))), { initialValue: { kind: 'loading' as const } });

  protected kilobytes(size: number): number { return Math.ceil(size / 1024); }
  reload(): void { this.attempt.update(attempt => attempt + 1); }
  protected remove(id: string): void { this.files.remove(id).subscribe({ next: () => this.reload(), error: () => this.reload() }); }
}

@Component({
  selector: 'report-button',
  template: `
    <button type="button" class="report" [disabled]="pending()" (click)="load()">Отчёт по заявкам</button>
    @if (problem()) { <p class="problem" role="alert">{{ problem() }}</p> }
  `,
})
export class ReportButton {
  private readonly files = inject(Files);
  protected readonly pending = signal(false);
  protected readonly problem = signal('');

  protected load(): void {
    this.pending.set(true); this.problem.set('');
    this.files.download('/api/reports/issues.csv').subscribe({
      next: saveFile,
      error: (error: unknown) => { this.problem.set(explain(error)); this.pending.set(false); },
      complete: () => this.pending.set(false),
    });
  }
}
