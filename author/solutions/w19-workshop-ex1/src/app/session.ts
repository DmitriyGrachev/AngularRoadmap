import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, map, type Observable, of, shareReplay, tap, throwError } from 'rxjs';
import type { User } from './user';

const unauthorized = (error: unknown) => error instanceof HttpErrorResponse && error.status === 401;

/** Кто сейчас вошёл. Правду знает сервер, здесь её копия для экрана. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);
  private readonly current = signal<User | null>(null);
  readonly user = this.current.asReadonly();
  readonly isAdmin = computed(() => this.current()?.role === 'ADMIN');

  private readonly entered = signal(0);
  /** Сколько раз входили с открытия страницы. Число выросло — прежние 401 уже ничего не значат. */
  readonly visits = this.entered.asReadonly();

  /** Ответ запоминается: и «вошла Ольга», и «никто». Сбой не запоминается. */
  private readonly asked$ = this.http.get<User>('/api/session').pipe(
    catchError((error: unknown) => unauthorized(error) ? of(null) : throwError(() => error)),
    tap(user => this.current.set(user)),
    shareReplay({ bufferSize: 1, refCount: false }),
  );

  /** Спрашивает сервер, кто вошёл. Сколько бы мест ни ждало ответа, запрос один. */
  restore(): Observable<User | null> {
    return this.asked$.pipe(catchError(() => of(null)));
  }

  /** Узнаёт ли нас сервер сейчас. Не ответил — считаем, что да: об этом мы ничего нового не узнали. */
  check(): Observable<boolean> {
    return this.http.get('/api/session').pipe(map(() => true), catchError((error: unknown) => of(!unauthorized(error))));
  }

  signIn(login: string, password: string): Observable<User> {
    return this.http.post<User>('/api/session', { login, password }).pipe(tap(user => {
      this.current.set(user);
      this.entered.update(count => count + 1);
    }));
  }

  /** 401 означает, что сессии уже нет: этого мы и хотели. При других отказах человек всё ещё вошёл. */
  signOut(): Observable<unknown> {
    return this.http.delete('/api/session').pipe(
      catchError((error: unknown) => unauthorized(error) ? of(null) : throwError(() => error)),
      tap(() => this.current.set(null)),
    );
  }
}
