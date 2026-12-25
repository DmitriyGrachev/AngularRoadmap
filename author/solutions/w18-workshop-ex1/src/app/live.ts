import { computed, inject, Injectable, linkedSignal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { combineLatest, distinctUntilChanged, EMPTY, exhaustMap, filter, fromEvent, map, share, startWith, switchMap } from 'rxjs';
import { eventStream } from './event-stream';
import { Session } from './session';
import { SignInAgain } from './sign-in-again';

export type Connection = 'connecting' | 'online' | 'lost';

/** События сервера: одно соединение на всё приложение. */
@Injectable({ providedIn: 'root' })
export class Live {
  private readonly session = inject(Session);
  private readonly again = inject(SignInAgain);
  private readonly visible$ = fromEvent(document, 'visibilitychange').pipe(
    startWith(null),
    map(() => document.visibilityState === 'visible'),
    distinctUntilChanged(),
  );
  /** Который это вход. null — сервер нас не узнаёт, и слушать нечего. */
  private readonly visit$ = toObservable(computed(() => this.session.user() && !this.again.needed() ? this.session.visits() : null));
  /** Вкладку спрятали — соединение закрыто: оно занимает место из шести. Вошли снова — открыто заново. */
  private readonly events$ = combineLatest([this.visible$, this.visit$]).pipe(
    switchMap(([visible, visit]) => visible && visit !== null ? eventStream('/api/events', 'issue', 12_000) : EMPTY),
    share(),
  );

  private readonly known = linkedSignal<number, Connection>({ source: this.session.visits, computation: () => 'connecting' });
  readonly connection = this.known.asReadonly();

  /** Поводы перечитать: заявка изменилась или могла измениться, пока связи не было. */
  readonly reasons$ = this.events$.pipe(filter(({ kind }) => kind === 'open' || kind === 'message'));

  constructor() {
    this.events$.pipe(filter(({ kind }) => kind !== 'message'), takeUntilDestroyed()).subscribe(({ kind }) => this.known.set(kind === 'open' ? 'online' : 'lost'));
    // Почему сервер отказал, EventSource не говорит. Спрашиваем сами: может, закончился вход.
    this.events$.pipe(
      filter(({ kind }) => kind === 'refused'),
      exhaustMap(() => this.session.check()),
      takeUntilDestroyed(),
    ).subscribe(known => { if (!known) this.again.needed.set(true); });
  }
}
