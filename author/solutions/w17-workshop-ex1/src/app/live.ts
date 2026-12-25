import { Injectable, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, EMPTY, filter, fromEvent, map, share, startWith, switchMap } from 'rxjs';
import { eventStream } from './event-stream';

export type Connection = 'connecting' | 'online' | 'lost';

/** События сервера: одно соединение на всё приложение. */
@Injectable({ providedIn: 'root' })
export class Live {
  private readonly visible$ = fromEvent(document, 'visibilitychange').pipe(
    startWith(null),
    map(() => document.visibilityState === 'visible'),
    distinctUntilChanged(),
  );
  /** Вкладку спрятали — соединение закрыто: оно занимает место из шести. */
  private readonly events$ = this.visible$.pipe(
    switchMap(visible => visible ? eventStream('/api/events', 'issue', 12_000) : EMPTY),
    share(),
  );

  readonly connection: Signal<Connection> = toSignal(this.events$.pipe(
    filter(({ kind }) => kind !== 'message'),
    map(({ kind }): Connection => kind === 'open' ? 'online' : 'lost'),
  ), { initialValue: 'connecting' });

  /** Поводы перечитать: заявка изменилась или могла измениться, пока связи не было. */
  readonly reasons$ = this.events$.pipe(filter(({ kind }) => kind !== 'lost'));
}
