// Готовый файл: чтение и правка заявки.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Draft, Issue } from './issue';

@Injectable({ providedIn: 'root' })
export class IssueApi {
  private readonly http = inject(HttpClient);

  one(id: string): Observable<Issue> {
    return this.http.get<Issue>(`/api/issues/${encodeURIComponent(id)}`);
  }

  /** version — та, от которой отсчитаны правки. Уже другая — сервер ответит 409 и ничего не запишет. */
  change(id: string, changes: Partial<Draft> & Pick<Issue, 'version'>): Observable<Issue> {
    return this.http.patch<Issue>(`/api/issues/${encodeURIComponent(id)}`, changes);
  }
}
