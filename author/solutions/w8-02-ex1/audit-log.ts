import { inject, Injectable, signal } from '@angular/core';
import type { Entry } from './entry';
import { AUDIT_OPTIONS, AUDIT_SINK, NOW } from './tokens';

@Injectable({ providedIn: 'root' })
export class AuditLog {
  private readonly now = inject(NOW);
  private readonly options = inject(AUDIT_OPTIONS);
  private readonly sinks = inject(AUDIT_SINK, { optional: true }) ?? [];

  private readonly list = signal<readonly Entry[]>([]);
  /** Свежие записи первыми. */
  readonly entries = this.list.asReadonly();

  add(text: string): void {
    const entry = { at: this.now(), text };
    this.list.update(list => [entry, ...list].slice(0, this.options.limit));
    for (const sink of this.sinks) sink(entry);
  }
}
