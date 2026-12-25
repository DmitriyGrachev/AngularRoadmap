// Готовый файл: запрос на создание.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Issue, NewIssue } from './issue';

@Injectable({ providedIn: 'root' })
export class IssueApi {
  private readonly http = inject(HttpClient);

  /** Повтор с тем же ключом второй заявки не создаст: сервер вернёт ту, что появилась в первый раз. */
  create(draft: NewIssue, key: string): Observable<Issue> {
    return this.http.post<Issue>('/api/issues', draft, { headers: { 'Idempotency-Key': key } });
  }
}
