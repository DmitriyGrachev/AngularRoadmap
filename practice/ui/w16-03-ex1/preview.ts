// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w16-03
import { type HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { type ApplicationConfig, Component, inject, Injectable, signal } from '@angular/core';
import { defer, map, merge, NEVER, share, type Subscription, tap, timer } from 'rxjs';
import { WAYS } from './example';
import { reread } from './reread';
import { Recorder, TimeLine } from './timeline';
import { Wall } from './wall';

/** Когда случаются поводы, в миллисекундах. */
const REASONS: Readonly<Record<string, readonly number[]>> = {
  'Один повод': [300],
  'Пачка': Array.from({ length: 12 }, (_, index) => 300 + index * 40),
  'Без остановки': Array.from({ length: 16 }, (_, index) => 200 + index * 160),
};
const SCENES: readonly { title: string; reasons: readonly number[]; answers: readonly number[]; broken?: number }[] = [
  { title: 'Один повод', reasons: [300], answers: [300] },
  { title: 'Пачка', reasons: REASONS['Пачка'], answers: [300] },
  { title: 'Без остановки, сервер медленный', reasons: REASONS['Без остановки'], answers: [1100] },
  { title: 'Второе чтение не удалось', reasons: [200, 900, 2200], answers: [300], broken: 2 },
];
/** Поводы не заканчиваются: завтра тоже что-нибудь изменится. */
const happen = (moments: readonly number[]) => merge(NEVER, ...moments.map((ms, index) => timer(ms).pipe(map(() => index + 1))));

/** Все чтения стены, новые сверху. */
@Injectable({ providedIn: 'root' })
class RequestLog { readonly lines = signal<readonly string[]>([]); }
const watched: HttpInterceptorFn = (request, next) => {
  const { lines } = inject(RequestLog), line = `${new Date().toLocaleTimeString('ru')}  ${request.method} ${request.urlWithParams}`;
  return next(request).pipe(tap({ subscribe: () => lines.update(all => [line, ...all]) }));
};
export const config: ApplicationConfig = { providers: [provideHttpClient(withInterceptors([watched]))] };

@Component({
  selector: 'lesson-preview',
  imports: [TimeLine, Wall],
  template: `
    <section class="preview">
      <h2>Разобранный пример: когда отвечать на поводы</h2>
      <div class="scenes">@for (name of flows; track name) { <button type="button" (click)="show(name)">{{ name }}</button> }</div>
      @for (row of rows(); track row.name) {
        <div class="row"><span class="name">{{ row.name }}</span><span class="dots">@for (ms of row.moments; track $index) { <i [style.left.%]="ms / 35"></i> }</span><span class="count">{{ row.moments.length }}</span></div>
      }
    </section>
    <section class="preview">
      <h2>Ваш reread, пауза полсекунды</h2>
      <div class="scenes">@for (scene of scenes; track scene.title) { <button type="button" (click)="play(scene)">{{ scene.title }}</button> }</div>
      @if (own(); as run) { <time-line [marks]="run.marks()" [scale]="5000" /><pre class="preview-log">{{ log().join('\\n') }}</pre> }
    </section>
    <section class="preview">
      <h2>Стена дежурного</h2>
      @if (opened()) {
        <issue-wall />
        <details open><summary>Чтений: {{ requests.lines().length }}</summary><pre class="preview-log">{{ requests.lines().slice(0, 12).join('\\n') }}</pre></details>
        <button type="button" (click)="opened.set(false)">Уйти со стены</button>
      } @else { <button type="button" (click)="opened.set(true)">Открыть. Нужен practice:api</button> }
    </section>
  `,
  styles: `
    .scenes { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .scenes button { margin: 0 !important; }
    .row { display: grid; grid-template-columns: 220px 1fr 24px; gap: 12px; align-items: center; margin-block: 4px; }
    .name { font-size: .85rem; }
    .dots { position: relative; height: 22px; background: #f1f5f6; border-radius: 6px; }
    .dots i { position: absolute; top: 4px; width: 5px; height: 14px; border-radius: 2px; background: #1f6f54; }
    details { margin-block: 16px; }
  `,
})
export class Preview {
  protected readonly requests = inject(RequestLog);
  protected readonly flows = Object.keys(REASONS);
  protected readonly scenes = SCENES;
  protected readonly opened = signal(false);
  protected readonly rows = signal<readonly { name: string; moments: readonly number[] }[]>([]);
  protected readonly own = signal<Recorder | null>(null);
  protected readonly log = signal<readonly string[]>([]);
  private example: Subscription | undefined;
  private running: Subscription | undefined;

  protected show(name: string): void {
    this.example?.unsubscribe();
    const start = performance.now(), reason$ = happen(REASONS[name]).pipe(share()), names = ['Поводы', ...Object.keys(WAYS)];
    this.rows.set(names.map(name => ({ name, moments: [] })));
    const mark = (at: number) => () => this.rows.update(rows => rows.map((row, index) => index === at ? { ...row, moments: [...row.moments, performance.now() - start] } : row));
    this.example = merge(...Object.values(WAYS).map((way, index) => reason$.pipe(way, tap(mark(index + 1)))), reason$.pipe(tap(mark(0)))).subscribe();
  }

  protected play({ reasons, answers, broken }: (typeof SCENES)[number]): void {
    this.running?.unsubscribe();
    const recorder = new Recorder(), start = performance.now();
    const write = (text: string) => this.log.update(lines => [...lines, `${((performance.now() - start) / 1000).toFixed(1)} с  ${text}`]);
    let happened = 0, reads = 0;
    this.own.set(recorder);
    this.log.set([]);
    const reason$ = happen(reasons).pipe(tap(number => { happened = number; }));
    const read = () => defer(() => {
      const knows = happened, number = ++reads;
      return recorder.request(`чтение ${number}`, answers[0], number === broken ? new Error('503') : knows);
    });
    this.running = reread(reason$, read, 500).subscribe(result => write(result.kind === 'ready' ? `на экране учтено поводов: ${result.value} из ${happened}` : 'чтение не удалось'));
  }
}
