import { inject, Injectable, signal } from '@angular/core';
import type { Observable } from 'rxjs';
import { type Issue, IssueApi, type Page, type Status } from './issue.api';
import type { Reading } from './read-cache';

export interface Filter { readonly q: string; readonly status: Status | '' }

/** Заявки для экрана: чтение через кэш, запись — мимо него. */
@Injectable({ providedIn: 'root' })
export class IssueReader {
  private readonly api = inject(IssueApi);
  private readonly changes = signal(0);
  /** Растёт после каждой записи и после clear: по нему экран узнаёт, что пора перечитать. */
  readonly version = this.changes.asReadonly();

  // TODO: два кэша — страниц и отдельных заявок

  page(filter: Filter): Observable<Reading<Page>> {
    // TODO: одинаковый отбор — один и тот же ключ
    throw new Error('page ещё не написан');
  }

  issue(id: string): Observable<Reading<Issue>> {
    throw new Error('issue ещё не написан');
  }

  change(id: string, status: Status): Observable<Issue> {
    // TODO: что после записи известно, а чему больше нельзя верить?
    return this.api.change(id, { status });
  }

  /** Вошёл другой человек: чужое нельзя показать даже на миг. */
  clear(): void {
    // TODO
  }
}
