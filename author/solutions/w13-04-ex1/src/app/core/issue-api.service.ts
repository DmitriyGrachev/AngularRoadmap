import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Issue, IssuePage, IssueStatus, QueueQuery } from './models';

export const PAGE_SIZE = 10;

@Injectable({ providedIn: 'root' })
export class IssueApiService {
  private readonly http = inject(HttpClient);

  list(query: QueueQuery): Observable<IssuePage> {
    let params = new HttpParams().set('page', query.page).set('size', PAGE_SIZE);
    if (query.status) params = params.set('status', query.status);
    if (query.q) params = params.set('q', query.q);
    return this.http.get<IssuePage>('/api/issues', { params });
  }

  setStatus(id: string, status: IssueStatus): Observable<Issue> {
    return this.http.patch<Issue>('/api/issues/' + id, { status });
  }

  summary(): Observable<Record<IssueStatus, number>> {
    return this.http.get<Record<IssueStatus, number>>('/api/summary');
  }
}
