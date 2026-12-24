import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, Component, ElementRef, inject, Injector, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, finalize, map, type Observable, of } from 'rxjs';
import { ConfirmDelete } from './confirm-delete';
import { explain } from './explain';
import { Issues } from './issues';
import { type Issue, STATUS_LABELS } from './models';

/** Очередь с действиями над строкой: закрыть и удалить. */
@Component({
  selector: 'issue-queue',
  imports: [MatButtonModule, MatIconModule, MatMenuModule],
  templateUrl: './issue-queue.html',
})
export class IssueQueue {
  private readonly api = inject(Issues);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  private readonly injector = inject(Injector);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  protected readonly labels = STATUS_LABELS;
  protected readonly issues = signal<readonly Issue[]>([]);
  /** Номера заявок, с которыми сейчас что-то делает сервер. */
  protected readonly busy = signal<ReadonlySet<string>>(new Set());

  constructor() {
    this.api.first(8).pipe(takeUntilDestroyed()).subscribe(issues => this.issues.set(issues));
  }

  protected close(issue: Issue): void {
    this.run(issue, this.api.close(issue.id), saved => {
      this.issues.update(issues => issues.map(item => item.id === saved.id ? saved : item));
      this.tell(`${issue.id} закрыта`);
    }, () => this.close(issue));
  }

  /** Спрашивает и удаляет только после явного «Удалить». Escape и «Отмена» дают undefined и пустую строку. */
  protected ask(issue: Issue): void {
    // Окно открыли из пункта меню, а меню уже исчезло. Куда вернуть фокус, говорим сами.
    this.dialog.open<ConfirmDelete, Issue, boolean>(ConfirmDelete, { data: issue, role: 'alertdialog', restoreFocus: `#actions-${issue.id}` })
      .afterClosed().subscribe(confirmed => { if (confirmed === true) this.remove(issue); });
  }

  private remove(issue: Issue): void {
    const request = this.api.remove(issue.id).pipe(
      map(() => 'удалена'),
      // Кто-то успел раньше. Человек хотел, чтобы заявки не было, и её нет.
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) return of('уже удалена');
        throw error;
      }),
    );
    this.run(issue, request, how => this.forget(issue, how), () => this.remove(issue));
  }

  /** Один запрос на заявку за раз. Об отказе сообщаем, пока человек не ответит. */
  private run<T>({ id }: Issue, request: Observable<T>, done: (value: T) => void, again: () => void): void {
    if (this.busy().has(id)) return;
    this.busy.update(busy => new Set(busy).add(id));
    request.pipe(finalize(() => this.busy.update(busy => new Set([...busy].filter(other => other !== id))))).subscribe({
      next: done,
      error: (error: unknown) => this.snack.open(`${id}: ${explain(error)}`, 'Повторить').onAction().subscribe(again),
    });
  }

  private tell(text: string): void {
    this.snack.open(text, undefined, { duration: 5000 });
  }

  /** Убирает строку. Если фокус был на ней, он переходит к соседней, а не пропадает. */
  private forget({ id }: Issue, how: string): void {
    const index = this.issues().findIndex(issue => issue.id === id), focused = document.activeElement?.id === `actions-${id}`;
    this.issues.update(issues => issues.filter(issue => issue.id !== id));
    this.tell(`${id} ${how}`);
    if (!focused) return;
    const near = this.issues()[index] ?? this.issues().at(-1);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(near ? `#actions-${near.id}` : 'h1')?.focus(), { injector: this.injector });
  }
}
