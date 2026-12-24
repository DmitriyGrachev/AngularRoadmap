import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Issue, IssueQuery, IssueStatus, NewIssue, Page } from './models';

/** Запросы к серверу заявок. Методы описывают запрос, подписывается тот, кому нужен ответ. */
@Injectable({ providedIn: 'root' })
export class IssueApi {
  private readonly http = inject(HttpClient);

  list(query: IssueQuery): Observable<Page<Issue>> {
    // TODO: страница по 10 заявок и только заданные фильтры
    return this.http.get<Page<Issue>>('/api/issues');
  }

  get(id: string): Observable<Issue> {
    // TODO: номер может содержать любые знаки
    throw new Error(`Метод get не готов: ${id}`);
  }

  create(issue: NewIssue): Observable<Issue> {
    // TODO
    throw new Error(`Метод create не готов: ${issue.title}`);
  }

  changeStatus(id: string, status: IssueStatus): Observable<Issue> {
    // TODO: отправить только статус
    throw new Error(`Метод changeStatus не готов: ${id} ${status}`);
  }
}
