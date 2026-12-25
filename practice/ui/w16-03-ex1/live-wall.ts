import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { forkJoin, map, type Observable } from 'rxjs';

export interface Issue { readonly id: string; readonly title: string; readonly status: string }
export interface Wall { readonly totals: Readonly<Record<string, number>>; readonly latest: readonly Issue[]; readonly at: Date }
export interface WallState { readonly wall: Wall | null; readonly error: unknown }
export type Connection = 'connecting' | 'online' | 'lost';
const EMPTY_WALL: WallState = { wall: null, error: null };

/** Данные стены дежурного. Живёт вместе с компонентом Wall. */
@Injectable()
export class LiveWall {
  private readonly http = inject(HttpClient);

  /** Есть ли связь, по которой приходят события. */
  readonly connection: Signal<Connection> = signal('connecting'); // TODO

  // TODO: сейчас данные читаются один раз. Поводы перечитать: начало, открытое соединение, событие
  readonly state: Signal<WallState> = toSignal(this.load().pipe(map((wall): WallState => ({ wall, error: null }))), { initialValue: EMPTY_WALL });

  private load(): Observable<Wall> {
    return forkJoin({
      totals: this.http.get<Record<string, number>>('/api/summary'),
      latest: this.http.get<{ items: Issue[] }>('/api/issues?size=6').pipe(map(({ items }) => items)),
    }).pipe(map(parts => ({ ...parts, at: new Date() })));
  }
}
