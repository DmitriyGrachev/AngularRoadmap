// Готовый файл: запросы. Отказы доходят до страницы как HttpErrorResponse.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import type { Issue } from './models';

@Injectable({ providedIn: 'root' })
export class Issues {
  private readonly http = inject(HttpClient);

  first(size: number): Observable<Issue[]> {
    return this.http.get<{ items: Issue[] }>('/api/issues', { params: { size } }).pipe(map(({ items }) => items));
  }

  close(id: string): Observable<Issue> {
    return this.http.patch<Issue>(`/api/issues/${id}`, { status: 'DONE' });
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`/api/issues/${id}`);
  }
}
