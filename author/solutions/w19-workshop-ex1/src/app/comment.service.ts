import { HttpClient } from '@angular/common/http';
import { effect, inject, Injectable } from '@angular/core';
import { map, type Observable, Subject, tap } from 'rxjs';
import { background } from './background';
import { checked } from './bad-response';
import { commentSchema, commentsSchema, type IssueComment } from './comment.schema';
import { follow } from './follow';
import { Live } from './live';
import { type LiveState, toLiveState } from './load-state';
import { orNull } from './or-null';
import { ReadCache } from './read-cache';
import { Session } from './session';

type Comments = readonly IssueComment[];

/** Комментарии на сервере: адреса, память и обновление. О том, что ещё не отправлено, знает CommentDrafts. */
@Injectable({ providedIn: 'root' })
export class CommentService {
  private readonly http = inject(HttpClient);
  private readonly live = inject(Live);
  private readonly session = inject(Session);
  private readonly written$ = new Subject<void>();
  private readonly memory = new ReadCache((issue: string, silent) => this.load(issue, silent), { fresh: 0, limit: 50 });

  constructor() {
    effect(() => { if (!this.session.user()) this.memory.forget(); });
  }

  /** Сначала запомненные, потом настоящие, потом все изменения. */
  list(issue: string): Observable<LiveState<Comments>> {
    return toLiveState(follow(silent => this.memory.read(issue, silent), this.live.reasons$, this.written$));
  }

  /** Повтор с тем же ключом второго комментария не создаст: сервер вернёт тот, что появился в первый раз. */
  add(issue: string, text: string, key: string): Observable<IssueComment> {
    return this.http.post<unknown>(this.url(issue), { text }, { headers: { 'Idempotency-Key': key } }).pipe(
      checked(commentSchema),
      // Событие приходит и раньше ответа: тогда комментарий уже в списке.
      tap(added => this.written(issue, known => known.some(({ id }) => id === added.id) ? known : [...known, added])),
    );
  }

  /** Комментария уже нет — этого мы и хотели. */
  remove(issue: string, id: number): Observable<unknown> {
    return this.http.delete(`${this.url(issue)}/${id}`).pipe(orNull(), tap(() => this.written(issue, known => known.filter(comment => comment.id !== id))));
  }

  /** Сначала поправить запомненное, потом спросить сервер: экран не покажет прежнего даже на мгновение. */
  private written(issue: string, change: (known: Comments) => Comments): void {
    this.memory.revise((known, key) => key === issue ? change(known) : known);
    this.written$.next();
  }

  /** Заявки нет — нет и комментариев. Об этом скажет сама страница заявки. */
  private load(issue: string, silent: boolean): Observable<Comments> {
    return this.http.get<unknown>(this.url(issue), { context: background(silent) }).pipe(checked(commentsSchema), orNull(), map(found => found?.items ?? []));
  }

  private url(issue: string): string {
    return `/api/issues/${encodeURIComponent(issue)}/comments`;
  }
}
