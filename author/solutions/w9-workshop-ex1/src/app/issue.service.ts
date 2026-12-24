import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, type Observable, of, startWith, Subject, switchMap, tap, throwError } from 'rxjs';
import { type IssueQuery, toParams } from './issue-query';
import type { Issue, IssueStatus, Page } from './models';

/** Единственное место, которое знает адреса сервера. Чтение описывает запрос, подписываются страницы. */
@Injectable({ providedIn: 'root' })
export class IssueService {
  private readonly http = inject(HttpClient);
  private readonly changed$ = new Subject<void>();

  /** Сколько заявок открыто. null — ещё не знаем или сервер не ответил. */
  readonly openCount = toSignal(
    this.changed$.pipe(
      startWith(undefined),
      switchMap(() => this.http.get<Record<IssueStatus, number>>('/api/summary').pipe(
        map(summary => summary.OPEN),
        catchError(() => of(null)),
      )),
    ),
    { initialValue: null },
  );

  list(query: IssueQuery): Observable<Page<Issue>> {
    return this.http.get<Page<Issue>>('/api/issues', { params: toParams(query) });
  }

  /** null — такой заявки нет. Это ответ, а не сбой: показывать его нужно иначе. */
  get(id: string): Observable<Issue | null> {
    return this.http.get<Issue>(this.url(id)).pipe(
      catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404 ? of(null) : throwError(() => error)),
    );
  }

  changeStatus(id: string, status: IssueStatus): Observable<Issue> {
    return this.http.patch<Issue>(this.url(id), { status }).pipe(tap(() => this.changed$.next()));
  }

  private url(id: string): string {
    return `/api/issues/${encodeURIComponent(id)}`;
  }
}
