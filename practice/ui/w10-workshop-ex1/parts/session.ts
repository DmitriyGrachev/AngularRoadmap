// Готовый файл: итог занятия w10-04.
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, type Observable, of, shareReplay, tap, throwError } from 'rxjs';
import type { User } from './user';

const unauthorized = (error: unknown) => error instanceof HttpErrorResponse && error.status === 401;

/** Кто сейчас вошёл. Правду знает сервер, здесь её копия для экрана. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);
  private readonly current = signal<User | null>(null);
  readonly user = this.current.asReadonly();
  readonly isAdmin = computed(() => this.current()?.role === 'ADMIN');

  /**
   * Ответ запоминается: и «вошла Ольга», и «никто». Сбой не запоминается.
   * refCount: true здесь не подходит. Router отписывается сразу после первого значения, и ответ был бы забыт.
   */
  private readonly asked$ = this.http.get<User>('/api/session').pipe(
    catchError((error: unknown) => unauthorized(error) ? of(null) : throwError(() => error)),
    tap(user => this.current.set(user)),
    shareReplay({ bufferSize: 1, refCount: false }),
  );

  /** Спрашивает сервер, кто вошёл. Сколько бы мест ни ждало ответа, запрос один. */
  restore(): Observable<User | null> {
    return this.asked$.pipe(catchError(() => of(null)));
  }

  signIn(login: string, password: string): Observable<User> {
    return this.http.post<User>('/api/session', { login, password }).pipe(tap(user => this.current.set(user)));
  }

  /** 401 означает, что сессии уже нет: этого мы и хотели. При других отказах человек всё ещё вошёл. */
  signOut(): Observable<unknown> {
    return this.http.delete('/api/session').pipe(
      catchError((error: unknown) => unauthorized(error) ? of(null) : throwError(() => error)),
      tap(() => this.expire()),
    );
  }

  /** Сервер больше не узнаёт нас: забываем, кто вошёл. */
  expire(): void {
    this.current.set(null);
  }
}
