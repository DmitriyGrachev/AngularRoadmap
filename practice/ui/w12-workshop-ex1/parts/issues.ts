// Готовый файл: запросы о заявках. Отказы доходят до вызвавшего как HttpErrorResponse.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { IssueQuery } from './issue-query';
import type { Issue, IssueDraft, Page } from './models';

@Injectable({ providedIn: 'root' })
export class Issues {
  private readonly http = inject(HttpClient);

  list({ q, status, ...rest }: IssueQuery): Observable<Page<Issue>> {
    const text = q.trim();
    return this.http.get<Page<Issue>>('/api/issues', { params: { ...rest, ...(text && { q: text }), ...(status && { status }) } });
  }

  create(draft: IssueDraft): Observable<Issue> {
    return this.http.post<Issue>('/api/issues', draft);
  }

  update(id: string, changes: Partial<IssueDraft>): Observable<Issue> {
    return this.http.patch<Issue>(`/api/issues/${id}`, changes);
  }

  close(id: string): Observable<Issue> {
    return this.http.patch<Issue>(`/api/issues/${id}`, { status: 'DONE' });
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`/api/issues/${id}`);
  }
}
