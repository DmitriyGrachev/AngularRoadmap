import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

/** Последнее сообщение. Его показывает AppComponent на любой странице. */
@Injectable({ providedIn: 'root' })
export class MessageService {
  private readonly text = new BehaviorSubject('');
  readonly text$ = this.text.asObservable();

  show(text: string): void {
    this.text.next(text);
  }

  clear(): void {
    this.text.next('');
  }
}
