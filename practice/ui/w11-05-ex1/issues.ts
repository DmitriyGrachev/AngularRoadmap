// Готовый файл: запросы к серверу.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import type { Issue, IssueDraft } from './models';

@Injectable({ providedIn: 'root' })
export class Issues {
  private readonly http = inject(HttpClient);

  search(): Observable<Issue[]> {
    return this.http.get<{ items: Issue[] }>('/api/issues').pipe(map(({ items }) => items));
  }

  find(id: string): Observable<Issue> {
    return this.http.get<Issue>(`/api/issues/${encodeURIComponent(id)}`);
  }

  /** Есть ли заявка с таким названием, не считая except. Регистр букв сервер не различает. */
  isTaken(title: string, except = ''): Observable<boolean> {
    return this.http.get<{ taken: boolean }>('/api/titles', { params: { title, except } }).pipe(map(({ taken }) => taken));
  }

  /** Поля, которых нет в changes, сервер оставит прежними. В ответе — вся заявка. */
  update(id: string, changes: Partial<IssueDraft>): Observable<Issue> {
    return this.http.patch<Issue>(`/api/issues/${encodeURIComponent(id)}`, changes);
  }
}
