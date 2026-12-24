import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { type Observable, shareReplay, startWith, Subject, switchMap } from 'rxjs';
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
  private readonly refresh$ = new Subject<void>();

  /** Один запрос на всех. Последнее состояние хранится, пока есть хоть один подписчик. */
  readonly summary$: Observable<LoadState<Summary>> = this.refresh$.pipe(
    startWith(undefined),
    switchMap(() => toLoadState(this.http.get<Summary>('/api/summary'))),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  refresh(): void {
    this.refresh$.next();
  }
}
