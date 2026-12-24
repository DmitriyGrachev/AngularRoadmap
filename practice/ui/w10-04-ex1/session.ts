import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { type Observable, of } from 'rxjs';
import type { User } from './user';

/** Кто сейчас вошёл. Правду знает сервер, здесь её копия для экрана. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);
  private readonly current = signal<User | null>(null);
  readonly user = this.current.asReadonly();
  readonly isAdmin = computed(() => false); // TODO: роль ADMIN

  /** Спрашивает сервер, кто вошёл. Сколько бы мест ни ждало ответа, запрос один. */
  restore(): Observable<User | null> {
    // TODO: GET /api/session; 401 — никто не вошёл, сбой — пока считаем так же, но в следующий раз спросим снова
    return of(null);
  }

  signIn(login: string, password: string): Observable<User> {
    // TODO: запомнить того, кто вошёл
    return this.http.post<User>('/api/session', { login, password });
  }

  signOut(): Observable<unknown> {
    // TODO: забыть, но только если сервер действительно завершил сессию
    return this.http.delete('/api/session');
  }

  /** Сервер больше не узнаёт нас: забываем, кто вошёл. */
  expire(): void {
    this.current.set(null);
  }
}
