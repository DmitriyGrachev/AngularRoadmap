// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w16-02
import { type HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { type ApplicationConfig, Component, effect, inject, Injectable, Injector, signal } from '@angular/core';
import { concatMap, delay, from, type Observable, of, type Subscription, tap, timer } from 'rxjs';
import { Autosave } from './autosave';
import { Board } from './board';
import { atOnce, type Edit, perIssue, together } from './example';
import { Recorder, TimeLine } from './timeline';

/** Все записи доски, новые сверху. */
@Injectable({ providedIn: 'root' })
class RequestLog { readonly lines = signal<readonly string[]>([]); }
const watched: HttpInterceptorFn = (request, next) => {
  const { lines } = inject(RequestLog);
  return next(request).pipe(tap({ subscribe: () => { if (request.method === 'PATCH') lines.update(all => [`PATCH ${request.url.slice(-7)} ${JSON.stringify(request.body)}`, ...all]); } }));
};
export const config: ApplicationConfig = { providers: [provideHttpClient(withInterceptors([watched]))] };

/** Правки приходят каждые 100 мс. Первая запись заявки А долгая. */
const EDITS: readonly Edit[] = [{ id: 'А', text: 'пис' }, { id: 'Б', text: 'счёт' }, { id: 'А', text: 'письмо' }, { id: 'Б', text: 'счета' }];
const WAYS = { 'Одна очередь на всех': together, 'Без очереди': atOnce, 'Очередь на каждую заявку': perIssue };

interface Patch { readonly title?: string; readonly status?: string }
type Step = readonly [ms: number, id: string, patch: Patch | 'повторить'];
const SCENES: readonly { title: string; steps: readonly Step[]; answers?: readonly number[] }[] = [
  { title: 'Набор текста', steps: [[0, 'А', { title: 'п' }], [80, 'А', { title: 'пи' }], [160, 'А', { title: 'пис' }], [600, 'А', { title: 'письмо' }], [700, 'А', { status: 'DONE' }]] },
  { title: 'Две заявки', steps: [[0, 'А', { title: 'письмо' }], [50, 'Б', { title: 'счёт' }], [500, 'А', { status: 'DONE' }]] },
  { title: 'Сервер моргнул', answers: [503, 503], steps: [[0, 'А', { title: 'письмо' }], [1000, 'А', { status: 'DONE' }]] },
  { title: 'Отказ насовсем', answers: [400], steps: [[0, 'А', { title: 'x' }], [1500, 'А', 'повторить']] },
];

@Component({
  selector: 'lesson-preview',
  imports: [Board, TimeLine],
  template: `
    <section class="preview">
      <h2>Разобранный пример: четыре правки подряд</h2>
      <div class="scenes">@for (way of ways; track way) { <button type="button" (click)="show(way)">{{ way }}</button> }</div>
      @if (example(); as run) { <time-line [marks]="run.marks()" [scale]="3000" /><p>На сервере осталось: {{ server() }}</p> }
    </section>
    <section class="preview">
      <h2>Ваш Autosave: пауза 300 мс, повторы через 500 и 1000</h2>
      <div class="scenes">@for (scene of scenes; track scene.title) { <button type="button" (click)="play(scene)">{{ scene.title }}</button> }</div>
      @if (own(); as run) { <time-line [marks]="run.marks()" [scale]="4000" /><pre class="preview-log">{{ log().join('\\n') }}</pre> }
    </section>
    <section class="preview">
      <h2>Доска</h2>
      @if (opened()) {
        <issue-board />
        <details open><summary>Записей: {{ requests.lines().length }}</summary><pre class="preview-log">{{ requests.lines().slice(0, 12).join('\\n') }}</pre></details>
      } @else { <button type="button" (click)="opened.set(true)">Открыть. Нужен practice:api</button> }
    </section>
  `,
  styles: '.scenes { display: flex; flex-wrap: wrap; gap: 8px; } .scenes button { margin: 0 !important; } details { margin-top: 16px; }',
})
export class Preview {
  private readonly injector = inject(Injector);
  protected readonly requests = inject(RequestLog);
  protected readonly ways = Object.keys(WAYS) as (keyof typeof WAYS)[];
  protected readonly scenes = SCENES;
  protected readonly opened = signal(false);
  protected readonly example = signal<Recorder | null>(null);
  protected readonly server = signal('');
  protected readonly own = signal<Recorder | null>(null);
  protected readonly log = signal<readonly string[]>([]);
  private running: (Subscription | { unsubscribe(): void })[] = [];

  protected show(way: keyof typeof WAYS): void {
    const recorder = new Recorder(), kept = new Map<string, string>();
    const save = ({ id, text }: Edit): Observable<unknown> => recorder.request(`${id}: ${text}`, text === 'пис' ? 1200 : 400, text).pipe(tap(() => { kept.set(id, text); this.server.set([...kept].map(pair => pair.join(': ')).join(', ')); }));
    this.server.set('');
    this.example.set(recorder);
    from(EDITS).pipe(concatMap((edit, index) => of(edit).pipe(delay(index ? 100 : 0))), WAYS[way](save)).subscribe();
  }

  protected play({ steps, answers = [] }: (typeof SCENES)[number]): void {
    for (const part of this.running) part.unsubscribe();
    const recorder = new Recorder(), start = performance.now(), left = [...answers];
    let last = '';
    const write = (text: string) => {
      if (text === last) return;
      last = text;
      this.log.update(lines => [...lines, `${((performance.now() - start) / 1000).toFixed(1)} с  ${text}`]);
    };
    this.own.set(recorder);
    this.log.set([]);
    const autosave = new Autosave<Patch>((id, patch) => {
      const status = left.shift(), name = `${id} ${JSON.stringify(patch)}`;
      return recorder.request(name, 400, status ? new Error(String(status)) : patch);
    }, { pause: 300, retries: [500, 1000], temporary: error => (error as Error).message === '503' });
    const watch = effect(() => {
      const states = [...autosave.states()].map(([id, state]) => `${id} — ${state.kind}`);
      if (states.length) write(`${states.join(', ')}. Не сохранено: ${autosave.unsaved()}`);
    }, { injector: this.injector, manualCleanup: true });
    this.running = [{ unsubscribe: () => watch.destroy() }, ...steps.map(([ms, id, patch]) => timer(ms).subscribe(() => patch === 'повторить' ? autosave.retry(id) : autosave.change(id, patch)))];
  }
}
