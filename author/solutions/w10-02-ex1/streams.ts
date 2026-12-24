import { catchError, combineLatest, concatMap, exhaustMap, forkJoin, map, type Observable, of, startWith, switchMap, withLatestFrom } from 'rxjs';
import type { Issue, IssuePage, IssueSource, SaveResult, SaveState } from './models';

/** Страница заявки одним значением. Без самой заявки страницы нет, остальное — по возможности. */
export function loadIssuePage(id: string, source: IssueSource): Observable<IssuePage> {
  const issueWithAuthor$ = source.issue(id).pipe(
    switchMap(issue => source.author(issue.authorId).pipe(
      catchError(() => of(null)),
      map(author => ({ issue, author })),
    )),
  );
  const comments$ = source.comments(id).pipe(catchError(() => of(null)));
  return forkJoin({ main: issueWithAuthor$, comments: comments$ }).pipe(map(({ main, comments }) => ({ ...main, comments })));
}

/** Заявки, в названии которых есть текст. Отмеченные стоят первыми. */
export function visibleIssues(issues$: Observable<readonly Issue[]>, text$: Observable<string>, marked$: Observable<ReadonlySet<string>>): Observable<Issue[]> {
  return combineLatest([issues$, text$.pipe(startWith('')), marked$.pipe(startWith(new Set<string>()))]).pipe(
    map(([issues, text, marked]) => {
      const found = issues.filter(issue => issue.title.toLowerCase().includes(text.trim().toLowerCase()));
      return [...found.filter(issue => marked.has(issue.id)), ...found.filter(issue => !marked.has(issue.id))];
    }),
  );
}

/** Для каждого нажатия — фильтр, который действует в эту минуту. */
export function exportRequests<Filter>(click$: Observable<unknown>, filter$: Observable<Filter>): Observable<Filter> {
  return click$.pipe(withLatestFrom(filter$), map(([, filter]) => filter));
}

/** Кнопка «Сохранить». Пока сохраняем, повторные нажатия не считаются. */
export function saveOnClick(click$: Observable<unknown>, save: () => Observable<unknown>): Observable<SaveState> {
  return click$.pipe(
    exhaustMap(() => save().pipe(
      map((): SaveState => 'saved'),
      catchError(() => of<SaveState>('failed')),
      startWith<SaveState>('saving'),
    )),
  );
}

/** Правки сохраняются по одной, в том порядке, в котором сделаны. Ни одна не теряется. */
export function saveInOrder(change$: Observable<string>, save: (change: string) => Observable<unknown>): Observable<SaveResult> {
  return change$.pipe(
    concatMap(change => save(change).pipe(
      map(() => ({ change, saved: true })),
      catchError(() => of({ change, saved: false })),
    )),
  );
}
