import { Component, inject, signal } from '@angular/core';
import { catchError, map, of, retry, switchMap, tap } from 'rxjs';
import { explain } from './explain';
import { Issues } from './issues';

@Component({
  selector: 'retry-example',
  template: `
    <button type="button" (click)="create()">Создать заявку с автоматическим повтором</button>
    <p>Что увидел человек: <strong class="shown">{{ shown() }}</strong></p>
    <p>Что на сервере: <strong class="real">{{ real() }}</strong></p>
  `,
})
export class RetryExample {
  private readonly issues = inject(Issues);
  protected readonly shown = signal('—');
  protected readonly real = signal('—');

  protected create(): void {
    const title = `Проверка связи ${new Date().toLocaleTimeString('ru')}`;
    this.issues.create({ title, description: '', priority: 'LOW' }).pipe(
      retry(1),
      map(issue => `Создана ${issue.id}`),
      catchError(error => of(explain(error))),
      tap(text => this.shown.set(text)),
      switchMap(() => this.issues.isTaken(title)),
    ).subscribe(taken => this.real.set(taken ? 'заявка есть' : 'заявки нет'));
  }
}
