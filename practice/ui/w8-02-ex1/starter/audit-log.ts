import { Injectable, signal } from '@angular/core';
import type { Entry } from './entry';

// Сейчас всё зашито внутри: время, предел и получатель. Возьмите их из tokens.ts.
@Injectable({ providedIn: 'root' })
export class AuditLog {
  private readonly list = signal<readonly Entry[]>([]);
  /** Свежие записи первыми. */
  readonly entries = this.list.asReadonly();

  add(text: string): void {
    const entry = { at: Date.now(), text };
    this.list.update(list => [entry, ...list].slice(0, 5));
    console.log(entry);
  }
}
