// Готовый файл: запросы. Отказы доходят до доски как HttpErrorResponse.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import type { Issue, IssueStatus } from './models';

@Injectable({ providedIn: 'root' })
export class Issues {
  private readonly http = inject(HttpClient);

  first(size: number): Observable<Issue[]> {
    return this.http.get<{ items: Issue[] }>('/api/issues', { params: { size } }).pipe(map(({ items }) => items));
  }

  move(id: string, status: IssueStatus): Observable<Issue> {
    return this.http.patch<Issue>(`/api/issues/${id}`, { status });
  }
}
