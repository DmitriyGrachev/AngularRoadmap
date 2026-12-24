// Готовый файл: кто сейчас вошёл.
import { Injectable, signal } from '@angular/core';

export interface User {
  name: string;
  role: 'USER' | 'ADMIN';
}

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly current = signal<User | null>(null);
  readonly user = this.current.asReadonly();

  signIn(user: User): void {
    this.current.set(user);
  }

  signOut(): void {
    this.current.set(null);
  }
}
