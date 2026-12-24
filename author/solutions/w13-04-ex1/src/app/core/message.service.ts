import { Injectable, signal } from '@angular/core';

/** Последнее сообщение. Его показывает AppComponent на любой странице. */
@Injectable({ providedIn: 'root' })
export class MessageService {
  private readonly current = signal('');
  readonly text = this.current.asReadonly();

  show(text: string): void {
    this.current.set(text);
  }

  clear(): void {
    this.current.set('');
  }
}
