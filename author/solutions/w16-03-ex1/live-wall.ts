import { HttpClient } from '@angular/common/http';
import { inject, Injectable, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, EMPTY, filter, forkJoin, fromEvent, map, merge, type Observable, of, scan, share, startWith, switchMap } from 'rxjs';
import { eventStream } from './event-stream';
import { reread } from './reread';

export interface Issue { readonly id: string; readonly title: string; readonly status: string }
export interface Wall { readonly totals: Readonly<Record<string, number>>; readonly latest: readonly Issue[]; readonly at: Date }
export interface WallState { readonly wall: Wall | null; readonly error: unknown }
export type Connection = 'connecting' | 'online' | 'lost';
const EMPTY_WALL: WallState = { wall: null, error: null };

/** Данные стены дежурного. Живёт вместе с компонентом Wall. */
@Injectable()
export class LiveWall {
  private readonly http = inject(HttpClient);
  private readonly visible$ = fromEvent(document, 'visibilitychange').pipe(startWith(null), map(() => document.visibilityState === 'visible'), distinctUntilChanged());
  /** Одно соединение на обоих подписчиков. Вкладку спрятали — соединение закрыто: оно занимает место из шести. */
  private readonly events$ = this.visible$.pipe(switchMap(visible => visible ? eventStream('/api/events', 'issue', 12_000) : EMPTY), share());

  /** Есть ли связь, по которой приходят события. */
  readonly connection: Signal<Connection> = toSignal(this.events$.pipe(
    filter(({ kind }) => kind !== 'message'),
    map(({ kind }): Connection => kind === 'open' ? 'online' : 'lost'),
  ), { initialValue: 'connecting' });

  /** Поводы: начало, открытое соединение (до него могли что-то изменить) и событие. */
  readonly state: Signal<WallState> = toSignal(
    reread(merge(of('начало'), this.events$.pipe(filter(({ kind }) => kind !== 'lost'))), () => this.load(), 500).pipe(
      scan((state: WallState, next) => next.kind === 'ready' ? { wall: next.value, error: null } : { ...state, error: next.error }, EMPTY_WALL),
    ),
    { initialValue: EMPTY_WALL },
  );

  private load(): Observable<Wall> {
    return forkJoin({
      totals: this.http.get<Record<string, number>>('/api/summary'),
      latest: this.http.get<{ items: Issue[] }>('/api/issues?size=6').pipe(map(({ items }) => items)),
    }).pipe(map(parts => ({ ...parts, at: new Date() })));
  }
}
