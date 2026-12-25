// Готовый файл: стол дежурного. Список и карточка читают через ваш IssueReader.
import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, type Observable, of, startWith, switchMap } from 'rxjs';
import type { Issue, Page, Status } from './issue.api';
import { type Filter, IssueReader } from './issue-reader';
import type { Reading } from './read-cache';

/** Экран знает ещё два состояния: показать пока нечего и показать нечего совсем. */
type Screen<T> = Reading<T> | { readonly kind: 'loading' } | { readonly kind: 'failed' };
const onScreen = <T>(reading$: Observable<Reading<T>>): Observable<Screen<T>> => reading$.pipe(
  startWith<Screen<T>>({ kind: 'loading' }),
  catchError(() => of<Screen<T>>({ kind: 'failed' })),
);
const valueOf = <T>(screen: Screen<T>): T | null => 'value' in screen ? screen.value : null;

const STATUSES: Record<Status, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };

@Component({
  selector: 'issue-desk',
  template: `
    <form class="filter" (submit)="$event.preventDefault()">
      <label>Поиск <input type="search" name="q" [value]="filter().q" (input)="narrow({ q: q.value })" #q /></label>
      <label>Статус
        <select name="status" [value]="filter().status" (change)="narrow({ status: status.value })" #status>
          <option value="">Любой</option>
          @for (item of statuses; track item[0]) { <option [value]="item[0]">{{ item[1] }}</option> }
        </select>
      </label>
      <button type="button" class="switch" (click)="reader.clear()">Вошёл другой человек</button>
    </form>
    <div class="desk">
      <section class="list" aria-label="Заявки">
        <p class="state">{{ note(page().kind) }}</p>
        @for (issue of pageValue()?.items; track issue.id) {
          <button type="button" class="row" [attr.aria-current]="issue.id === chosen()" (click)="chosen.set(issue.id)">{{ issue.title }} <small>{{ names[issue.status] }}</small></button>
        } @empty { @if (pageValue()) { <p>Ничего не найдено</p> } }
      </section>
      <section class="card" aria-label="Заявка">
        @if (chosen()) {
          <p class="state">{{ note(issue().kind) }}</p>
          @if (issueValue(); as value) {
            <h3>{{ value.title }}</h3>
            <p>{{ value.id }} · {{ names[value.status] }}</p>
            <button type="button" class="change" (click)="change(value)">{{ value.status === 'DONE' ? 'Открыть снова' : 'Закрыть' }}</button>
            <p class="problem" role="alert">{{ problem() }}</p>
          }
        } @else { <p>Выберите заявку</p> }
      </section>
    </div>
  `,
  styles: `
    .filter { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; margin-bottom: 12px; }
    .desk { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 24px; }
    .row { display: block; width: 100%; margin: 0 0 6px !important; padding: 8px 12px; border: 1px solid #dce3e6; border-radius: 6px; background: #fff; text-align: left; cursor: pointer; }
    .row[aria-current='true'] { border-color: #1e6b52; background: #e8f3ee; }
    small { color: #526975; }
    .state { min-height: 1.6em; margin: 0 0 6px; color: #8a5300; }
    .problem { min-height: 1.6em; color: #9c2f1f; }
  `,
})
export class Desk {
  protected readonly reader = inject(IssueReader);
  protected readonly names = STATUSES;
  protected readonly statuses = Object.entries(STATUSES);
  protected readonly filter = signal<Filter>({ q: '', status: '' });
  protected readonly chosen = signal('');
  protected readonly problem = signal('');

  private readonly pageWanted = computed(() => ({ filter: this.filter(), version: this.reader.version() }));
  private readonly issueWanted = computed(() => ({ id: this.chosen(), version: this.reader.version() }));

  protected readonly page = toSignal(toObservable(this.pageWanted).pipe(
    switchMap(({ filter }) => onScreen<Page>(this.reader.page(filter))),
  ), { initialValue: { kind: 'loading' } as Screen<Page> });
  protected readonly issue = toSignal(toObservable(this.issueWanted).pipe(
    switchMap(({ id }) => id ? onScreen<Issue>(this.reader.issue(id)) : of<Screen<Issue>>({ kind: 'loading' })),
  ), { initialValue: { kind: 'loading' } as Screen<Issue> });
  protected readonly pageValue = computed(() => valueOf(this.page()));
  protected readonly issueValue = computed(() => valueOf(this.issue()));

  protected narrow(part: Partial<Record<keyof Filter, string>>): void {
    this.filter.update(filter => ({ ...filter, ...part }) as Filter);
  }

  protected note(kind: Screen<unknown>['kind']): string {
    return { loading: 'Загружаем…', failed: 'Не загрузилось', fresh: '', updating: 'Обновляем…', outdated: 'Не удалось обновить. Это то, что мы помним' }[kind];
  }

  protected change({ id, status }: Issue): void {
    this.problem.set('');
    this.reader.change(id, status === 'DONE' ? 'OPEN' : 'DONE').subscribe({ error: () => this.problem.set('Неизвестно, сохранилось ли. Перечитываем') });
  }
}
