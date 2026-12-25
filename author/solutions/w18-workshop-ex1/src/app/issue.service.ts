import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, defer, map, merge, type MonoTypeOperatorFunction, type Observable, of, startWith, Subject, switchMap, tap, throwError } from 'rxjs';
import { background } from './background';
import { checked } from './bad-response';
import { writeOver } from './conflict';
import { type IssueQuery, toParams } from './issue-query';
import { issuePageSchema, issueSchema, planSchema } from './issue.schema';
import { Live } from './live';
import { type LiveState, toLiveState } from './load-state';
import type { Issue, IssueChanges, IssueDraft, IssueStatus, Page, Plan, PlanDraft, Seen } from './models';
import { problemOf } from './problem';
import { ReadCache, type Reading } from './read-cache';
import { type Reread, reread } from './reread';
import { Session } from './session';
import { samePlan } from './steps';

/** По событиям читаем не чаще двух раз в секунду. */
const PAUSE = 500;

/** «Такой заявки нет» — ответ, а не сбой. 404 без нашего type — это уже не о заявке. */
const orNull = <T>(): MonoTypeOperatorFunction<T | null> => catchError((error: unknown) => problemOf(error).kind === 'not-found' ? of(null) : throwError(() => error));

/**
 * Единственное место, которое знает адреса сервера. Дальше идут только проверенные ответы. Чтение описывает запрос, подписываются страницы.
 * silent — читает сама страница, человек этого не просил.
 */
@Injectable({ providedIn: 'root' })
export class IssueService {
  private readonly http = inject(HttpClient);
  private readonly live = inject(Live);
  private readonly session = inject(Session);
  private readonly written$ = new Subject<void>();

  /** fresh: 0 — запомненное показываем, но всегда спрашиваем заново. */
  private readonly pages = new ReadCache((key: string, silent) => this.getPage(key, silent), { fresh: 0, limit: 20 });
  private readonly issues = new ReadCache((id: string, silent) => this.get(id, silent), { fresh: 0, limit: 50 });
  private readonly plans = new ReadCache((id: string, silent): Observable<Plan | null> => this.getSteps(id, silent).pipe(orNull()), { fresh: 0, limit: 50 });
  /** Последняя известная версия каждой заявки. Нажатию «закрыть» всё равно, что в ней ещё изменили, но без версии сервер не запишет. */
  private readonly versions = new Map<string, number>();

  /** Сколько заявок в каждом статусе. null — ещё не знаем или сервер не ответил. Один ответ на всё приложение. */
  readonly summary = toSignal(
    toObservable(this.session.user).pipe(
      switchMap(user => user ? this.follow(() => this.http.get<Record<IssueStatus, number>>('/api/summary', { context: background() })) : of(null)),
      map(answer => answer?.kind === 'ready' ? answer.value : null),
    ),
    { initialValue: null },
  );
  readonly openCount = computed(() => this.summary()?.OPEN ?? null);

  constructor() {
    // Вышли. Следующему человеку чужая память не нужна.
    effect(() => {
      if (this.session.user()) return;
      for (const memory of [this.pages, this.issues, this.plans]) memory.forget();
      this.versions.clear();
    });
  }

  /** Страница списка: сначала запомненная, потом настоящая, потом все её изменения. */
  list(query: IssueQuery): Observable<LiveState<Page<Issue>>> {
    const key = new URLSearchParams(Object.entries(toParams(query)).map(([name, value]) => [name, String(value)])).toString();
    return toLiveState(this.follow(silent => this.pages.read(key, silent)));
  }

  /** То же для одной заявки. null — такой заявки нет. */
  issue(id: string): Observable<LiveState<Issue | null>> {
    return toLiveState(this.follow(silent => this.issues.read(id, silent)));
  }

  /** Для правки: мимо памяти. Сначала ответ сервера, потом всё, что с заявкой делают другие. Свои записи здесь не повод. */
  watch(id: string): Observable<LiveState<Issue | null>> {
    const read = (silent: boolean) => this.get(id, silent).pipe(map((value): Reading<Issue | null> => ({ kind: 'fresh', value })));
    return toLiveState(this.reread(read));
  }

  /** Один ответ прямо с сервера. null — такой заявки нет. */
  get(id: string, silent = false): Observable<Issue | null> {
    return this.http.get<unknown>(this.url(id), { context: background(silent) }).pipe(checked(issueSchema), tap(issue => this.remember(issue)), orNull());
  }

  /** Шаги заявки помнятся и обновляются так же, как она сама. */
  steps(id: string): Observable<LiveState<Plan | null>> {
    return toLiveState(this.follow(silent => this.plans.read(id, silent)));
  }

  /** Для правки: открываем только по ответу сервера. Дальше — всё, что с шагами делают, включая нас самих. */
  watchSteps(id: string): Observable<LiveState<Plan | null>> {
    return defer(() => {
      this.plans.forget(other => other === id);
      return this.steps(id);
    });
  }

  /** Заменяет план той версии, которая названа. В ответе те же шаги в том же порядке, у новых появились номера. */
  saveSteps(id: string, plan: PlanDraft): Observable<Plan> {
    return this.http.put<unknown>(`${this.url(id)}/steps`, plan).pipe(checked(planSchema), tap(saved => this.planned(id, saved)));
  }

  /** Отмечает шаги, номер → сделан. Заменить можно только план целиком, поэтому берём свежий: в том, что на экране, может не быть чужих шагов. */
  markSteps(id: string, marks: Readonly<Record<string, boolean>>): Observable<Plan> {
    return this.getSteps(id).pipe(switchMap(plan => writeOver(plan, planSchema, known => {
      const items = known.items.map(step => ({ ...step, done: marks[step.id] ?? step.done }));
      return samePlan(known.items, items) ? of(known).pipe(tap(() => this.planned(id, known))) : this.saveSteps(id, { version: known.version, items });
    })));
  }

  /** Занято ли название другой заявкой. except — та, которую правят. Человек в это время печатает. */
  isTaken(title: string, except = ''): Observable<boolean> {
    return this.http.get<{ taken: boolean }>('/api/titles', { params: { title, except }, context: background() }).pipe(map(({ taken }) => taken));
  }

  /** Повтор с тем же ключом второй заявки не создаст: сервер вернёт ту, что появилась в первый раз. */
  create(draft: IssueDraft, key: string): Observable<Issue> {
    return this.http.post<unknown>('/api/issues', draft, { headers: { 'Idempotency-Key': key } }).pipe(checked(issueSchema), tap(issue => this.written(issue)));
  }

  /** Правка. Сервер примет её, только если заявка всё ещё та, которую видел человек. */
  update({ id, version }: Seen, changes: IssueChanges): Observable<Issue> {
    return this.http.patch<unknown>(this.url(id), { ...changes, version }).pipe(checked(issueSchema), tap(issue => this.written(issue)));
  }

  /** Нажатие. Каким станет поле, человек уже решил, а остальные поля останутся такими, какими их сделали другие. */
  set(id: string, changes: IssueChanges): Observable<Issue> {
    return writeOver<Seen, Issue>({ id, version: this.versions.get(id) ?? 0 }, issueSchema, seen => this.update(seen, changes));
  }

  /** Удаляет навсегда. Заявки уже нет — этого мы и хотели. */
  remove(id: string): Observable<unknown> {
    return this.http.delete(this.url(id)).pipe(orNull(), tap(() => this.removed(id)));
  }

  /** Читает сейчас, после каждой своей записи и по событиям сервера. */
  private follow<T>(read: (silent: boolean) => Observable<T>): Observable<Reread<T>> {
    return this.written$.pipe(
      map(() => true),
      startWith(false),
      switchMap(silent => this.reread(read, silent)),
    );
  }

  /** Первого чтения человек ждёт. Остальные страница затевает сама. */
  private reread<T>(read: (silent: boolean) => Observable<T>, silent = false): Observable<Reread<T>> {
    return defer(() => {
      let first = !silent;
      return reread(merge(of('начало'), this.live.reasons$), () => {
        const answer$ = read(!first);
        first = false;
        return answer$;
      }, PAUSE);
    });
  }

  /** Ответ на запись — самое свежее, что мы знаем. Без него экран успел бы показать прежний статус. */
  private written(issue: Issue): void {
    this.remember(issue);
    this.issues.put(issue.id, issue);
    this.pages.revise(page => ({ ...page, items: page.items.map(item => item.id === issue.id ? issue : item) }));
    this.pages.expire();
    this.written$.next();
  }

  private planned(id: string, plan: Plan): void {
    this.plans.put(id, plan);
    this.written$.next();
  }

  private removed(id: string): void {
    this.issues.put(id, null);
    this.plans.put(id, null);
    this.pages.revise(page => {
      const items = page.items.filter(issue => issue.id !== id);
      return { ...page, items, total: page.total - (page.items.length - items.length) };
    });
    this.pages.expire();
    this.written$.next();
  }

  private getPage(key: string, silent: boolean): Observable<Page<Issue>> {
    const params = Object.fromEntries(new URLSearchParams(key));
    return this.http.get<unknown>('/api/issues', { params, context: background(silent) }).pipe(checked(issuePageSchema), tap(({ items }) => items.forEach(issue => this.remember(issue))));
  }

  private getSteps(id: string, silent = false): Observable<Plan> {
    return this.http.get<unknown>(`${this.url(id)}/steps`, { context: background(silent) }).pipe(checked(planSchema));
  }

  private remember({ id, version }: Issue): void {
    this.versions.set(id, version);
  }

  private url(id: string): string {
    return `/api/issues/${encodeURIComponent(id)}`;
  }
}
