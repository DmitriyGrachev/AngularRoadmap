// Готовый файл: запросы к серверу заявок. Каждая подписка — новый запрос.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';
export interface Issue { readonly id: string; readonly title: string; readonly status: Status; readonly createdAt: string }
export interface Page { readonly items: readonly Issue[]; readonly total: number }

@Injectable({ providedIn: 'root' })
export class IssueApi {
  private readonly http = inject(HttpClient);

  /** query — готовые параметры: 'q=письмо&status=OPEN'. Пустая строка — все заявки. */
  page(query: string): Observable<Page> {
    return this.http.get<Page>(`/api/issues?size=6${query && `&${query}`}`);
  }

  issue(id: string): Observable<Issue> {
    return this.http.get<Issue>(`/api/issues/${encodeURIComponent(id)}`);
  }

  change(id: string, patch: { readonly status: Status }): Observable<Issue> {
    return this.http.patch<Issue>(`/api/issues/${encodeURIComponent(id)}`, patch);
  }
}
