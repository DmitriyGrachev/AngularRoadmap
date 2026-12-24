import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { checked } from './bad-response';
import { type IssuePage, issuePageSchema } from './issue.schema';

@Injectable({ providedIn: 'root' })
export class IssueApi {
  private readonly http = inject(HttpClient);

  list(): Observable<IssuePage> {
    return this.http.get<unknown>('/api/issues').pipe(checked(issuePageSchema));
  }
}
