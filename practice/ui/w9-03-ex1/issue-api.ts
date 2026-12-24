// Готовый файл: итог занятия w9-01.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Issue, IssueQuery, IssueStatus, NewIssue, Page } from './models';

/** Запросы к серверу заявок. Методы описывают запрос, подписывается тот, кому нужен ответ. */
@Injectable({ providedIn: 'root' })
export class IssueApi {
  private readonly http = inject(HttpClient);

  list({ page, status, priority, q }: IssueQuery): Observable<Page<Issue>> {
    const params: Record<string, string | number> = { page, size: 10 };
    if (status) params['status'] = status;
    if (priority) params['priority'] = priority;
    if (q?.trim()) params['q'] = q.trim();
    return this.http.get<Page<Issue>>('/api/issues', { params });
  }

  get(id: string): Observable<Issue> {
    return this.http.get<Issue>(this.url(id));
  }

  create(issue: NewIssue): Observable<Issue> {
    return this.http.post<Issue>('/api/issues', issue);
  }

  changeStatus(id: string, status: IssueStatus): Observable<Issue> {
    return this.http.patch<Issue>(this.url(id), { status });
  }

  /** Косая черта или пробел в номере не должны изменить адрес. */
  private url(id: string): string {
    return `/api/issues/${encodeURIComponent(id)}`;
  }
}
