import { Component, signal } from '@angular/core';
import { concatMap, exhaustMap, map, mergeMap, type Observable, type OperatorFunction, switchMap, take, tap, timer } from 'rxjs';
import { Recorder, TimeLine } from './timeline';

/** Одни и те же нажатия, один и тот же запрос. Разница только в операторе. */
const OPERATORS: Record<string, (work: (letter: string) => Observable<string>) => OperatorFunction<string, string>> = {
  switchMap: work => switchMap(work),
  concatMap: work => concatMap(work),
  mergeMap: work => mergeMap(work),
  exhaustMap: work => exhaustMap(work),
};

@Component({
  selector: 'operators-example',
  imports: [TimeLine],
  template: `
    <button type="button" (click)="play()">Проиграть</button>
    @for (row of rows(); track row) {
      <h3>{{ row.name }}</h3>
      <time-line [marks]="row.recorder.marks()" />
    }
  `,
})
export class OperatorsExample {
  protected readonly rows = signal<readonly { name: string; recorder: Recorder }[]>([]);

  protected play(): void {
    this.rows.set(Object.entries(OPERATORS).map(([name, operator]) => {
      const recorder = new Recorder();
      const clicks$ = timer(0, 400).pipe(take(3), map(index => 'АБВ'[index]), tap(letter => recorder.point(letter)));
      clicks$.pipe(operator(letter => recorder.request(`запрос ${letter}`, 900, letter))).subscribe();
      return { name, recorder };
    }));
  }
}
