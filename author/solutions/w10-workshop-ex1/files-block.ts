import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap, throwError } from 'rxjs';
import { explain } from './parts/explain';
import { Files } from './parts/files';
import { type LoadState, toLoadState } from './parts/load-state';
import type { StoredFile } from './parts/models';
import { Notifications } from './parts/notifications';
import { UploadFile } from './parts/upload-file';

type FilesState = LoadState<StoredFile[]>;

/** Файлы: список, отправка, удаление. Свои загрузка, отказ и повтор. */
@Component({
  selector: 'files-block',
  imports: [UploadFile],
  template: `
    <h2>Файлы</h2>
    <upload-file (uploaded)="saved($event)" />
    @let current = shown();
    @switch (current.kind) {
      @case ('loading') { <p class="loading">Загружаем список…</p> }
      @case ('failed') { <p class="failed" role="alert">{{ current.message }} <button type="button" class="retry" (click)="reload()">Повторить</button></p> }
      @case ('ready') {
        <ul class="files" [attr.aria-busy]="state().kind === 'loading'">
          @for (file of current.value; track file.id) {
            <li class="file">
              <a class="name" [href]="'/api/files/' + file.id" download>{{ file.name }}</a>
              <button type="button" class="remove" [disabled]="removing().has(file.id)" [attr.aria-label]="'Удалить ' + file.name" (click)="remove(file)">Удалить</button>
            </li>
          } @empty { <li class="empty">Файлов пока нет</li> }
        </ul>
      }
    }
  `,
})
export class FilesBlock {
  private readonly files = inject(Files);
  private readonly notifications = inject(Notifications);
  private readonly attempt = signal(0);
  protected readonly state = toSignal<FilesState, FilesState>(
    toObservable(this.attempt).pipe(switchMap(() => toLoadState(this.files.list()))),
    { initialValue: { kind: 'loading' } },
  );
  /** Пока список перечитывают, прежние строки остаются на месте. */
  protected readonly shown = linkedSignal<FilesState, FilesState>({
    source: this.state,
    computation: (state, previous) => state.kind === 'loading' && previous?.value.kind === 'ready' ? previous.value : state,
  });
  /** Файлы, которые сейчас удаляются. У каждого своё ожидание. */
  protected readonly removing = signal<ReadonlySet<string>>(new Set());

  protected reload(): void {
    this.attempt.update(attempt => attempt + 1);
  }

  protected saved(file: StoredFile): void {
    this.notifications.say(`Файл «${file.name}» сохранён`);
    this.reload();
  }

  protected remove(file: StoredFile): void {
    this.mark(file.id, true);
    // Без takeUntilDestroyed: начатое удаление не отменяют, даже если человек ушёл.
    this.files.remove(file.id).pipe(
      // 404 — файл уже удалил кто-то другой. Цель достигнута.
      catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404 ? of(null) : throwError(() => error)),
    ).subscribe({
      next: () => {
        this.mark(file.id, false);
        this.notifications.say(`Файл «${file.name}» удалён`);
        this.reload();
      },
      error: (error: unknown) => {
        this.mark(file.id, false);
        this.notifications.say(`Файл «${file.name}» не удалён. ${explain(error)}`, 'problem');
      },
    });
  }

  private mark(id: string, removing: boolean): void {
    this.removing.update(ids => {
      const next = new Set(ids);
      if (removing) next.add(id); else next.delete(id);
      return next;
    });
  }
}
