import { BreakpointObserver } from '@angular/cdk/layout';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, Component, computed, effect, ElementRef, inject, Injector, input, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, type PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { catchError, debounceTime, finalize, map, type Observable, of, Subject, switchMap } from 'rxjs';
import { IssueDialog } from './issue-dialog';
import { ConfirmDelete } from './parts/confirm-delete';
import { explain } from './parts/explain';
import { PAGE_SIZES, readQuery } from './parts/issue-query';
import { Issues } from './parts/issues';
import { type LoadState, toLoadState } from './parts/load-state';
import { type Issue, type Page, PRIORITY_LABELS, STATUS_LABELS, STATUSES } from './parts/models';

/** Рабочий экран: /issues?q=…&status=OPEN&sort=title&dir=asc&page=2&size=5. */
@Component({
  selector: 'issue-desk',
  imports: [DatePipe, MatButtonModule, MatIconModule, MatInputModule, MatMenuModule, MatPaginatorModule, MatProgressBarModule, MatSelectModule, MatSortModule, MatTableModule],
  templateUrl: './issue-desk.html',
  styleUrl: './issue-desk.scss',
})
export class IssueDesk {
  readonly q = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly dir = input<string>();
  readonly page = input<string>();
  readonly size = input<string>();

  protected readonly sizes = PAGE_SIZES;
  protected readonly statuses = STATUSES;
  protected readonly statusLabels = STATUS_LABELS;
  private readonly issues = inject(Issues);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  private readonly injector = inject(Injector);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  protected readonly query = computed(() =>
    readQuery({ q: this.q(), status: this.status(), sort: this.sort(), dir: this.dir(), page: this.page(), size: this.size() }));
  private readonly attempt = signal(0);
  protected readonly state = toSignal(
    toObservable(computed(() => ({ query: this.query(), attempt: this.attempt() }))).pipe(
      switchMap(({ query }) => toLoadState(this.issues.list(query))),
    ),
    { initialValue: { kind: 'loading' as const } },
  );
  protected readonly busy = computed(() => this.state().kind === 'loading');
  /** Последняя пришедшая страница. Пока едет новая, на экране остаётся она. */
  protected readonly shown = linkedSignal<LoadState<Page<Issue>>, Page<Issue> | null>({
    source: this.state,
    computation: (state, previous) => state.kind === 'ready' ? state.value : previous?.value ?? null,
  });
  /** Номера заявок, с которыми сейчас что-то делает сервер. */
  protected readonly working = signal<ReadonlySet<string>>(new Set());

  /** На узком экране срочность и дата переезжают под название. */
  protected readonly narrow = toSignal(
    inject(BreakpointObserver).observe('(max-width: 700px)').pipe(map(({ matches }) => matches)),
    { initialValue: false },
  );
  protected readonly columns = computed(() =>
    this.narrow() ? ['title', 'status', 'actions'] : ['title', 'status', 'priority', 'created', 'actions']);

  /** Набранный текст. В адрес он попадает, когда человек перестал печатать. */
  protected readonly typed$ = new Subject<string>();

  constructor() {
    this.typed$.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(q => this.go({ q: q || null, page: null }, true));

    // Страницы может не стать: удалили её последнюю строку или номер набрали руками.
    effect(() => {
      const page = this.shown();
      if (page && page.items.length === 0 && page.total > 0) this.go({ page: Math.ceil(page.total / page.size) }, true);
    });

    // Строка с фокусом может исчезнуть: её удалили, закрыли при отборе по статусу, переименовали.
    // effect срабатывает до перерисовки, поэтому кнопка этой строки ещё на странице.
    effect(() => {
      const items = this.shown()?.items ?? [];
      const buttons = [...this.host.nativeElement.querySelectorAll('[id^=actions-]')], index = buttons.findIndex(button => button === document.activeElement);
      if (index < 0 || items.some(issue => `actions-${issue.id}` === buttons[index]?.id)) return;
      const near = items[index] ?? items.at(-1);
      this.focus(near ? `#actions-${near.id}` : 'h1');
    });
  }

  protected statusOf(issue: Issue): string { return STATUS_LABELS[issue.status]; }
  protected priorityOf(issue: Issue): string { return PRIORITY_LABELS[issue.priority]; }
  /** После каждой загрузки объекты новые. По номеру таблица узнаёт прежние строки и не рисует их заново. */
  protected readonly byId = (_index: number, issue: Issue): string => issue.id;

  protected reload(): void {
    this.attempt.update(attempt => attempt + 1);
  }

  protected turn({ pageIndex, pageSize }: PageEvent): void {
    this.go({ page: pageIndex > 0 ? pageIndex + 1 : null, size: pageSize });
  }

  /** Меняет часть адреса. null убирает параметр. */
  protected go(queryParams: Record<string, string | number | null>, replaceUrl = false): void {
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl });
  }

  protected reset(): void {
    this.go({ q: null, status: null, page: null });
    this.focus('#q');
  }

  /** null — новая заявка. */
  protected edit(issue: Issue | null): void {
    this.dialog.open<IssueDialog, Issue | null, Issue>(IssueDialog, {
      data: issue,
      width: '560px',
      restoreFocus: issue ? `#actions-${issue.id}` : '#create',
      closePredicate: (_result, _config, window) => !(window instanceof IssueDialog) || window.mayClose(),
    }).afterClosed().subscribe(saved => {
      if (!saved) return;
      this.tell(`${saved.id} ${issue ? 'сохранена' : 'создана'}`);
      this.reload();
    });
  }

  protected close(issue: Issue): void {
    this.run(issue, this.issues.close(issue.id), () => { this.tell(`${issue.id} закрыта`); this.reload(); }, () => this.close(issue));
  }

  protected ask(issue: Issue): void {
    this.dialog.open<ConfirmDelete, Issue, boolean>(ConfirmDelete, { data: issue, role: 'alertdialog', restoreFocus: `#actions-${issue.id}` })
      .afterClosed().subscribe(confirmed => { if (confirmed === true) this.remove(issue); });
  }

  private remove(issue: Issue): void {
    const request = this.issues.remove(issue.id).pipe(
      map(() => 'удалена'),
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) return of('уже удалена');
        throw error;
      }),
    );
    this.run(issue, request, how => this.forget(issue, how), () => this.remove(issue));
  }

  /** Один запрос на заявку за раз. Об отказе сообщаем, пока человек не ответит. */
  private run<T>({ id }: Issue, request: Observable<T>, done: (value: T) => void, again: () => void): void {
    if (this.working().has(id)) return;
    this.working.update(ids => new Set(ids).add(id));
    request.pipe(finalize(() => this.working.update(ids => new Set([...ids].filter(other => other !== id))))).subscribe({
      next: done,
      error: (error: unknown) => this.snack.open(`${id}: ${explain(error)}`, 'Повторить').onAction().subscribe(again),
    });
  }

  /** Убирает строку сразу, а потом перечитывает список: на освободившееся место приедет следующая заявка. */
  private forget({ id }: Issue, how: string): void {
    this.shown.update(page => page && { ...page, items: page.items.filter(issue => issue.id !== id), total: page.total - 1 });
    this.tell(`${id} ${how}`);
    this.reload();
  }

  private tell(text: string): void {
    this.snack.open(text, undefined, { duration: 5000 });
  }

  private focus(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }
}
