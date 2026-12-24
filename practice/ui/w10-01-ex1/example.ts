import { AsyncPipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { finalize, interval, map, shareReplay, tap } from 'rxjs';

const clock$ = interval(1000).pipe(
  tap({ subscribe: () => console.log('часы пошли') }),
  finalize(() => console.log('часы остановились')),
  map(seconds => seconds + 1),
  shareReplay({ bufferSize: 1, refCount: true }),
);

@Component({
  selector: 'clock-example',
  imports: [AsyncPipe],
  template: `
    <button type="button" (click)="first.set(!first())">Первые часы</button>
    <button type="button" (click)="second.set(!second())">Вторые часы</button>
    @if (first()) { <p>Первые: {{ (clock$ | async) ?? 'ждём' }}</p> }
    @if (second()) { <p>Вторые: {{ (clock$ | async) ?? 'ждём' }}</p> }
  `,
})
export class ClockExample {
  protected readonly clock$ = clock$;
  protected readonly first = signal(false);
  protected readonly second = signal(false);
}
