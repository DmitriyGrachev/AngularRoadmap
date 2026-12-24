// Готовый файл: запрос одной страницы.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Issue, IssueQuery, Page } from './models';

@Injectable({ providedIn: 'root' })
export class Issues {
  private readonly http = inject(HttpClient);

  list({ page, size, sort, dir }: IssueQuery): Observable<Page<Issue>> {
    return this.http.get<Page<Issue>>('/api/issues', { params: { page, size, sort, dir } });
  }
}
