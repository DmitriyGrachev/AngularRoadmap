import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, type Observable, of, startWith, Subject, switchMap, tap, throwError } from 'rxjs';
import { type IssueQuery, toParams } from './issue-query';
import type { Issue, IssueChanges, IssueDraft, IssueStatus, Page } from './models';

/** Единственное место, которое знает адреса сервера. Чтение описывает запрос, подписываются страницы. */
@Injectable({ providedIn: 'root' })
export class IssueService {
  private readonly http = inject(HttpClient);
  private readonly changed$ = new Subject<void>();

  /** Сколько заявок в каждом статусе. null — ещё не знаем или сервер не ответил. Один ответ на всё приложение. */
  readonly summary = toSignal(
    this.changed$.pipe(
      startWith(undefined),
      switchMap(() => this.http.get<Record<IssueStatus, number>>('/api/summary').pipe(catchError(() => of(null)))),
    ),
    { initialValue: null },
  );
  readonly openCount = computed(() => this.summary()?.OPEN ?? null);

  list(query: IssueQuery): Observable<Page<Issue>> {
    return this.http.get<Page<Issue>>('/api/issues', { params: toParams(query) });
  }

  /** null — такой заявки нет. Это ответ, а не сбой: показывать его нужно иначе. */
  get(id: string): Observable<Issue | null> {
    return this.http.get<Issue>(this.url(id)).pipe(
      catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404 ? of(null) : throwError(() => error)),
    );
  }

  /** Занято ли название другой заявкой. except — та, которую правят. */
  isTaken(title: string, except = ''): Observable<boolean> {
    return this.http.get<{ taken: boolean }>('/api/titles', { params: { title, except } }).pipe(map(({ taken }) => taken));
  }

  create(draft: IssueDraft): Observable<Issue> {
    return this.http.post<Issue>('/api/issues', draft).pipe(tap(() => this.changed$.next()));
  }

  update(id: string, changes: IssueChanges): Observable<Issue> {
    return this.http.patch<Issue>(this.url(id), changes).pipe(tap(() => this.changed$.next()));
  }

  private url(id: string): string {
    return `/api/issues/${encodeURIComponent(id)}`;
  }
}
