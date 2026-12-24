// Готовый файл: запросы к серверу.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import type { Issue, IssueDraft } from './models';

@Injectable({ providedIn: 'root' })
export class Issues {
  private readonly http = inject(HttpClient);

  search(q = ''): Observable<Issue[]> {
    return this.http.get<{ items: Issue[] }>('/api/issues', { params: { q } }).pipe(map(({ items }) => items));
  }

  find(id: string): Observable<Issue> {
    return this.http.get<Issue>(`/api/issues/${encodeURIComponent(id)}`);
  }

  /** Есть ли уже заявка с таким названием. Регистр букв сервер не различает. */
  isTaken(title: string): Observable<boolean> {
    return this.http.get<{ taken: boolean }>('/api/titles', { params: { title } }).pipe(map(({ taken }) => taken));
  }

  /** В ответе — созданная заявка с номером. */
  create(draft: IssueDraft): Observable<Issue> {
    return this.http.post<Issue>('/api/issues', draft);
  }
}
