import { inject, Injectable, signal } from '@angular/core';
import { type Observable, tap } from 'rxjs';
import { type Issue, IssueApi, type Page, type Status } from './issue.api';
import { ReadCache, type Reading } from './read-cache';

export interface Filter { readonly q: string; readonly status: Status | '' }

/** Десять секунд хватает, чтобы ходить между списком и заявкой без ожидания. */
const FRESH = 10_000;

/** Заявки для экрана: чтение через кэш, запись — мимо него. */
@Injectable({ providedIn: 'root' })
export class IssueReader {
  private readonly api = inject(IssueApi);
  private readonly changes = signal(0);
  /** Растёт после каждой записи и после clear: по нему экран узнаёт, что пора перечитать. */
  readonly version = this.changes.asReadonly();

  private readonly pages = new ReadCache((query: string) => this.api.page(query), { fresh: FRESH, limit: 20 });
  private readonly issues = new ReadCache((id: string) => this.api.issue(id), { fresh: FRESH, limit: 50 });

  page(filter: Filter): Observable<Reading<Page>> {
    return this.pages.read(pageKey(filter));
  }

  issue(id: string): Observable<Reading<Issue>> {
    return this.issues.read(id);
  }

  change(id: string, status: Status): Observable<Issue> {
    return this.api.change(id, { status }).pipe(
      tap({
        next: issue => this.issues.put(id, issue),
        // Отказ не значит, что сервер ничего не сделал: ответ мог потеряться.
        error: () => this.issues.expire(key => key === id),
      }),
      tap({ next: () => this.changed(), error: () => this.changed() }),
    );
  }

  /** Вошёл другой человек: чужое нельзя показать даже на миг. */
  clear(): void {
    this.issues.forget();
    this.pages.forget();
    this.changes.update(count => count + 1);
  }

  /** Заявка могла войти в любой отбор и выйти из него: обновить все страницы проще, чем вычислять какие. */
  private changed(): void {
    this.pages.expire();
    this.changes.update(count => count + 1);
  }
}

/** Одинаковый отбор — один ключ: порядок постоянный, лишнего нет. */
function pageKey({ q, status }: Filter): string {
  const chosen = { q: q.trim().toLowerCase(), status };
  return new URLSearchParams(Object.entries(chosen).filter(([, value]) => value)).toString();
}
