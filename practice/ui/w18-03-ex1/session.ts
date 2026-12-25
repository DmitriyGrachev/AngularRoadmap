// Готовый файл: Session из недели 10. Новое здесь — visits.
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

  private readonly entered = signal(0);
  /** Сколько раз входили с открытия страницы. Число выросло — прежние 401 уже ничего не значат. */
  readonly visits = this.entered.asReadonly();

  private readonly asked$ = this.http.get<User>('/api/session').pipe(
    catchError((error: unknown) => unauthorized(error) ? of(null) : throwError(() => error)),
    tap(user => this.current.set(user)),
    shareReplay({ bufferSize: 1, refCount: false }),
  );

  restore(): Observable<User | null> {
    return this.asked$.pipe(catchError(() => of(null)));
  }

  signIn(login: string, password: string): Observable<User> {
    return this.http.post<User>('/api/session', { login, password }).pipe(tap(user => {
      this.current.set(user);
      this.entered.update(count => count + 1);
    }));
  }
}
