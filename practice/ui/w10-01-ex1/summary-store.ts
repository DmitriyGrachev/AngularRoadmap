import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { type LoadState, toLoadState } from './load-state';

export interface Summary {
  OPEN: number;
  IN_PROGRESS: number;
  DONE: number;
}

/** Числа для всех страниц сразу. */
@Injectable({ providedIn: 'root' })
export class SummaryStore {
  private readonly http = inject(HttpClient);

  // TODO: один запрос на всех подписчиков, опоздавший сразу видит последнее состояние
  readonly summary$: Observable<LoadState<Summary>> = toLoadState(this.http.get<Summary>('/api/summary'));

  refresh(): void {
    // TODO: загрузить заново для всех, кто подписан
  }
}
