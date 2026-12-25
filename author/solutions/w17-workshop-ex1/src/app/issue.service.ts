import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, defer, map, merge, type MonoTypeOperatorFunction, type Observable, of, startWith, Subject, switchMap, tap, throwError } from 'rxjs';
import { checked } from './bad-response';
import { type IssueQuery, toParams } from './issue-query';
import { issuePageSchema, issueSchema, stepsSchema } from './issue.schema';
import { Live } from './live';
import { type LiveState, toLiveState } from './load-state';
import type { Issue, IssueChanges, IssueDraft, IssueStatus, Page, Step, StepDraft } from './models';
import { ReadCache, type Reading } from './read-cache';
import { type Reread, reread } from './reread';
import { samePlan } from './steps';

/** По событиям читаем не чаще двух раз в секунду. */
const PAUSE = 500;

/** 404 — ответ, а не сбой: показывать его нужно иначе. */
const orNull = <T>(): MonoTypeOperatorFunction<T | null> => catchError((error: unknown) => error instanceof HttpErrorResponse && error.status === 404 ? of(null) : throwError(() => error));

/** Единственное место, которое знает адреса сервера. Дальше идут только проверенные ответы. Чтение описывает запрос, подписываются страницы. */
@Injectable({ providedIn: 'root' })
export class IssueService {
  private readonly http = inject(HttpClient);
  private readonly live = inject(Live);
  private readonly written$ = new Subject<void>();

  /** fresh: 0 — запомненное показываем, но всегда спрашиваем заново. */
  private readonly pages = new ReadCache((key: string) => this.http.get<unknown>('/api/issues', { params: Object.fromEntries(new URLSearchParams(key)) }).pipe(checked(issuePageSchema)), { fresh: 0, limit: 20 });
  private readonly issues = new ReadCache((id: string) => this.get(id), { fresh: 0, limit: 50 });
  private readonly plans = new ReadCache((id: string): Observable<Step[] | null> => this.getSteps(id).pipe(orNull()), { fresh: 0, limit: 50 });

  /** Сколько заявок в каждом статусе. null — ещё не знаем или сервер не ответил. Один ответ на всё приложение. */
  readonly summary = toSignal(
    this.follow(() => this.http.get<Record<IssueStatus, number>>('/api/summary')).pipe(map(answer => answer.kind === 'ready' ? answer.value : null)),
    { initialValue: null },
  );
  readonly openCount = computed(() => this.summary()?.OPEN ?? null);

  /** Страница списка: сначала запомненная, потом настоящая, потом все её изменения. */
  list(query: IssueQuery): Observable<LiveState<Page<Issue>>> {
    const key = new URLSearchParams(Object.entries(toParams(query)).map(([name, value]) => [name, String(value)])).toString();
    return toLiveState(this.follow(() => this.pages.read(key)));
  }

  /** То же для одной заявки. null — такой заявки нет. */
  issue(id: string): Observable<LiveState<Issue | null>> {
    return toLiveState(this.follow(() => this.issues.read(id)));
  }

  /** Для правки: мимо памяти. Сначала ответ сервера, потом всё, что с заявкой делают другие. Свои записи здесь не повод. */
  watch(id: string): Observable<LiveState<Issue | null>> {
    const read = () => this.get(id).pipe(map((value): Reading<Issue | null> => ({ kind: 'fresh', value })));
    return toLiveState(reread(merge(of('начало'), this.live.reasons$), read, PAUSE));
  }

  /** Один ответ прямо с сервера. null — такой заявки нет. */
  get(id: string): Observable<Issue | null> {
    return this.http.get<unknown>(this.url(id)).pipe(checked(issueSchema), orNull());
  }

  /** Шаги заявки помнятся и обновляются так же, как она сама. */
  steps(id: string): Observable<LiveState<Step[] | null>> {
    return toLiveState(this.follow(() => this.plans.read(id)));
  }

  /** Для правки: открываем только по ответу сервера. Дальше — всё, что с шагами делают, включая нас самих. */
  watchSteps(id: string): Observable<LiveState<Step[] | null>> {
    return defer(() => {
      this.plans.forget(other => other === id);
      return this.steps(id);
    });
  }

  /** Заменяет план целиком. В ответе те же шаги в том же порядке, у новых появились номера. */
  saveSteps(id: string, items: readonly StepDraft[]): Observable<Step[]> {
    return this.http.put<unknown>(`${this.url(id)}/steps`, { items }).pipe(checked(stepsSchema), map(({ items }) => items), tap(items => this.planned(id, items)));
  }

  /** Отмечает шаги, номер → сделан. Заменить можно только план целиком, поэтому берём свежий: в том, что на экране, может не быть чужих шагов. */
  markSteps(id: string, marks: Readonly<Record<string, boolean>>): Observable<Step[]> {
    return this.getSteps(id).pipe(switchMap(steps => {
      const marked = steps.map(step => ({ ...step, done: marks[step.id] ?? step.done }));
      return samePlan(steps, marked) ? of(steps).pipe(tap(steps => this.planned(id, steps))) : this.saveSteps(id, marked);
    }));
  }

  /** Занято ли название другой заявкой. except — та, которую правят. */
  isTaken(title: string, except = ''): Observable<boolean> {
    return this.http.get<{ taken: boolean }>('/api/titles', { params: { title, except } }).pipe(map(({ taken }) => taken));
  }

  create(draft: IssueDraft): Observable<Issue> {
    return this.http.post<unknown>('/api/issues', draft).pipe(checked(issueSchema), tap(issue => this.written(issue)));
  }

  update(id: string, changes: IssueChanges): Observable<Issue> {
    return this.http.patch<unknown>(this.url(id), changes).pipe(checked(issueSchema), tap(issue => this.written(issue)));
  }

  /** Читает сейчас, после каждой своей записи и по событиям сервера. */
  private follow<T>(read: () => Observable<T>): Observable<Reread<T>> {
    return this.written$.pipe(
      startWith(undefined),
      switchMap(() => reread(merge(of('начало'), this.live.reasons$), read, PAUSE)),
    );
  }

  /** Ответ на запись — самое свежее, что мы знаем. Без него экран успел бы показать прежний статус. */
  private written(issue: Issue): void {
    this.issues.put(issue.id, issue);
    this.pages.revise(page => ({ ...page, items: page.items.map(item => item.id === issue.id ? issue : item) }));
    this.pages.expire();
    this.written$.next();
  }

  private planned(id: string, steps: Step[]): void {
    this.plans.put(id, steps);
    this.written$.next();
  }

  private getSteps(id: string): Observable<Step[]> {
    return this.http.get<unknown>(`${this.url(id)}/steps`).pipe(checked(stepsSchema), map(({ items }) => items));
  }

  private url(id: string): string {
    return `/api/issues/${encodeURIComponent(id)}`;
  }
}
