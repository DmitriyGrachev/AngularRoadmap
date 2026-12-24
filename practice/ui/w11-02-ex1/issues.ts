// Готовый файл: запрос к серверу.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class Issues {
  private readonly http = inject(HttpClient);

  /** Есть ли уже заявка с таким названием. Регистр букв сервер не различает. */
  isTaken(title: string): Observable<boolean> {
    return this.http.get<{ taken: boolean }>('/api/titles', { params: { title } }).pipe(map(({ taken }) => taken));
  }
}
