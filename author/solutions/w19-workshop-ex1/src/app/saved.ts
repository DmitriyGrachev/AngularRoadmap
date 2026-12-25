import { Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, fromEvent } from 'rxjs';

const KEY = 'saved-issues';

/** Номера избранных заявок, последняя добавленная — первая. Сами заявки здесь не хранятся: они устареют. */
@Injectable({ providedIn: 'root' })
export class Saved {
  private readonly list = signal(read());
  readonly ids = this.list.asReadonly();

  constructor() {
    // Избранное изменила другая вкладка: в своей это событие не приходит. Без key — хранилище очистили целиком.
    fromEvent<StorageEvent>(window, 'storage').pipe(
      filter(({ key }) => key === KEY || key === null),
      takeUntilDestroyed(),
    ).subscribe(() => this.list.set(read()));
  }

  has(id: string): boolean {
    return this.list().includes(id);
  }

  toggle(id: string): void {
    this.write(this.has(id) ? this.list().filter(other => other !== id) : [id, ...this.list()]);
  }

  remove(...gone: string[]): void {
    this.write(this.list().filter(id => !gone.includes(id)));
  }

  private write(ids: string[]): void {
    this.list.set(ids);
    try {
      localStorage.setItem(KEY, JSON.stringify(ids));
    } catch {
      // Хранилище переполнено или запрещено: избранное проживёт до закрытия вкладки.
    }
  }
}

/** В хранилище может лежать что угодно: его правят старая версия приложения и сам человек. */
function read(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string'))] : [];
  } catch {
    return [];
  }
}
