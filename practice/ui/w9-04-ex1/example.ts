import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, mergeMap, Subject, switchMap } from 'rxjs';

interface Choice {
  name: string;
  /** Адрес с scenario=slow отвечает через полторы секунды. */
  url: string;
}

/** Один и тот же выбор обрабатывают два потока. Нажмите сначала медленную кнопку, сразу за ней быструю. */
@Component({
  selector: 'race-example',
  template: `
    <p>
      <button type="button" (click)="choose$.next(open)">Открытые, медленно</button>
      <button type="button" (click)="choose$.next(done)">Закрытые, быстро</button>
    </p>
    <p>Выбрано: {{ chosen() }}</p>
    <p>mergeMap показывает: {{ merged() }}</p>
    <p>switchMap показывает: {{ switched() }}</p>
  `,
})
export class RaceExample {
  private readonly http = inject(HttpClient);
  protected readonly open: Choice = { name: 'открытые', url: '/api/issues?status=OPEN&size=1&scenario=slow' };
  protected readonly done: Choice = { name: 'закрытые', url: '/api/issues?status=DONE&size=1' };

  protected readonly choose$ = new Subject<Choice>();
  protected readonly chosen = toSignal(this.choose$.pipe(map(choice => choice.name)), { initialValue: 'ничего' });
  protected readonly merged = toSignal(this.choose$.pipe(mergeMap(choice => this.load(choice))), { initialValue: '—' });
  protected readonly switched = toSignal(this.choose$.pipe(switchMap(choice => this.load(choice))), { initialValue: '—' });

  private load({ name, url }: Choice) {
    return this.http.get<{ total: number }>(url).pipe(map(page => `${name}, ${page.total}`));
  }
}
