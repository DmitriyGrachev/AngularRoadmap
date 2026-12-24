// Готовый файл: данные занятия.
import type { Observable } from 'rxjs';

export interface Issue {
  id: string;
  title: string;
  authorId: string;
}

export interface Person {
  id: string;
  name: string;
}

/** Всё, что нужно странице заявки. null — эту часть получить не удалось. */
export interface IssuePage {
  issue: Issue;
  author: Person | null;
  comments: readonly string[] | null;
}

/** Откуда берутся части страницы. Каждый метод описывает один запрос. */
export interface IssueSource {
  issue(id: string): Observable<Issue>;
  author(id: string): Observable<Person>;
  comments(issueId: string): Observable<readonly string[]>;
}

export type SaveState = 'saving' | 'saved' | 'failed';

export interface SaveResult {
  change: string;
  saved: boolean;
}
