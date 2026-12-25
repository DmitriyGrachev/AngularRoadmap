// Готовый файл: картинка, на которой видно, когда шёл каждый запрос.
import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { defer, map, type Observable, tap, timer } from 'rxjs';

export interface Mark { name: string; start: number; end: number | null; outcome: 'идёт' | 'готово' | 'отказ' | 'отменён' }

/** Записывает начало и конец каждого запроса. */
export class Recorder {
  private readonly from = performance.now();
  private readonly list = signal<readonly Mark[]>([]);
  readonly marks = this.list.asReadonly();
  /** Сколько прошло от начала записи до последнего события. */
  readonly last = computed(() => Math.max(0, ...this.list().map(mark => mark.end ?? mark.start)));

  /** Выдуманный запрос: ответит через duration мс. Вместо ответа можно передать ошибку. */
  request<T>(name: string, duration: number, answer: T | Error): Observable<T> {
    return this.watch(name, timer(duration).pipe(map(() => { if (answer instanceof Error) throw answer; return answer; })));
  }

  /** Настоящий запрос: только записывается. */
  watch<T>(name: string, request$: Observable<T>): Observable<T> {
    return defer(() => {
      const index = this.list().length;
      this.list.update(marks => [...marks, { name, start: this.now(), end: null, outcome: 'идёт' }]);
      const close = (outcome: Mark['outcome']) => this.list.update(marks => marks.map((mark, at) => at === index && mark.end === null ? { ...mark, end: this.now(), outcome } : mark));
      return request$.pipe(tap({ next: () => close('готово'), error: () => close('отказ'), unsubscribe: () => close('отменён') }));
    });
  }

  private now(): number { return performance.now() - this.from; }
}

@Component({
  selector: 'time-line',
  host: { '[class.dense]': 'dense()' },
  template: `
    @for (mark of marks(); track $index) {
      <div class="track"><span class="mark" [class.failed]="mark.outcome === 'отказ'" [class.cancelled]="mark.outcome === 'отменён'"
        [style.left.%]="mark.start / scale() * 100" [style.width.%]="((mark.end ?? latest()) - mark.start) / scale() * 100">{{ mark.name }} · {{ mark.outcome }}</span></div>
    }
  `,
  styles: `
    :host { display: block; margin-block: 8px 16px; background: #f1f5f6; border-radius: 6px; overflow: hidden; }
    .track { position: relative; height: 26px; margin: 3px 0; }
    .mark { position: absolute; box-sizing: border-box; height: 100%; padding: 2px 8px; border-radius: 4px; background: #cfe5da; font-size: .8rem; line-height: 22px; white-space: nowrap; }
    .failed { background: #f3c9c2; }
    .cancelled { background: repeating-linear-gradient(135deg, #dde3e6 0 6px, #eef1f3 6px 12px); color: #526975; }
    :host(.dense) .track { height: 13px; margin: 1px 0; }
    :host(.dense) .mark { padding: 0 6px; border-radius: 2px; font-size: 10px; line-height: 13px; }
  `,
})
export class TimeLine {
  readonly marks = input.required<readonly Mark[]>();
  /** Сколько миллисекунд помещается по ширине. */
  readonly scale = input(3500);
  readonly dense = input(false, { transform: booleanAttribute });
  protected readonly latest = computed(() => Math.max(0, ...this.marks().map(mark => mark.end ?? mark.start)));
}
