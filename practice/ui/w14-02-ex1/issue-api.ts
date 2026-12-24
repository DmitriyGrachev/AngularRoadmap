import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { IssuePage } from './issue.schema';

@Injectable({ providedIn: 'root' })
export class IssueApi {
  private readonly http = inject(HttpClient);

  list(): Observable<IssuePage> {
    // TODO: сейчас это обещание, а не проверка
    return this.http.get<IssuePage>('/api/issues');
  }
}
