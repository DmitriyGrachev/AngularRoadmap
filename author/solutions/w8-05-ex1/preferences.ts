import { effect, Injectable, signal } from '@angular/core';

export const COMPACT_KEY = 'practice.compact';

/** Личные настройки вида. Должны пережить закрытие браузера. */
@Injectable({ providedIn: 'root' })
export class Preferences {
  /** В хранилище может лежать что угодно: включает вид только наше собственное значение. */
  readonly compact = signal(localStorage.getItem(COMPACT_KEY) === 'true');

  constructor() {
    // Хранилище браузера о signals не знает, поэтому здесь effect уместен.
    effect(() => localStorage.setItem(COMPACT_KEY, String(this.compact())));
  }
}
