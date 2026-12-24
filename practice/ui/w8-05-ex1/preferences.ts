import { Injectable, signal } from '@angular/core';

export const COMPACT_KEY = 'practice.compact';

/** Личные настройки вида. Должны пережить закрытие браузера. */
@Injectable({ providedIn: 'root' })
export class Preferences {
  readonly compact = signal(false); // TODO: прочитать из localStorage и сохранять изменения
}
