// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w16-01
import { type HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { type ApplicationConfig, Component, inject, Injectable, input, signal } from '@angular/core';
import { defer, map, type Observable, type Subscription, tap, timer } from 'rxjs';
import { Desk } from './desk';
import { SimpleCache } from './example';
import { ReadCache } from './read-cache';
import { Recorder, TimeLine } from './timeline';

/** Все запросы стола дежурного, новые сверху. */
@Injectable({ providedIn: 'root' })
class RequestLog { readonly lines = signal<readonly string[]>([]); }
const watched: HttpInterceptorFn = (request, next) => {
  const { lines } = inject(RequestLog);
  return next(request).pipe(tap({ subscribe: () => lines.update(all => [`${request.method} ${decodeURIComponent(request.urlWithParams)}`, ...all]) }));
};
export const config: ApplicationConfig = { providers: [provideHttpClient(withInterceptors([watched]))] };

/** Обещания, общие для примера и вашего кэша. */
interface Cache { read(key: string): Observable<string>; expire(): void; forget(): void }
type Step = readonly [ms: number, action: 'читает' | 'уходит' | 'устарело' | 'забыть', who?: string];
const SCENES: readonly { title: string; steps: readonly Step[]; broken?: number }[] = [
  { title: 'Двое сразу', steps: [[0, 'читает', 'Анна'], [200, 'читает', 'Борис'], [900, 'читает', 'Вера']] },
  { title: 'Вернулись позже', steps: [[0, 'читает', 'Анна'], [900, 'читает', 'Борис'], [2200, 'читает', 'Анна']] },
  { title: 'Ушли раньше ответа', steps: [[0, 'читает', 'Анна'], [200, 'уходит', 'Анна'], [900, 'читает', 'Борис']] },
  { title: 'Обновить не вышло', broken: 2, steps: [[0, 'читает', 'Анна'], [2000, 'читает', 'Борис']] },
  { title: 'Данные изменили', steps: [[0, 'читает', 'Анна'], [700, 'устарело'], [800, 'читает', 'Борис']] },
  { title: 'Забыли во время загрузки', steps: [[0, 'читает', 'Анна'], [200, 'забыть'], [350, 'читает', 'Борис'], [1200, 'читает', 'Вера']] },
];

/** Проигрывает сценарии на сервере, где у каждого ответа свой номер: по нему видно, старое ли показали. */
@Component({
  selector: 'cache-scenes',
  imports: [TimeLine],
  template: `
    <div class="scenes">@for (scene of scenes; track scene.title) { <button type="button" (click)="play(scene)">{{ scene.title }}</button> }</div>
    @if (recorder(); as current) {
      <time-line [marks]="current.marks()" [scale]="3000" />
      <pre class="preview-log">{{ log().join('\\n') }}</pre>
    }
  `,
  styles: '.scenes { display: flex; flex-wrap: wrap; gap: 8px; } .scenes button { margin: 0 !important; }',
})
export class CacheScenes {
  readonly make = input.required<(load: (key: string) => Observable<string>) => Cache>();
  protected readonly scenes = SCENES;
  protected readonly recorder = signal<Recorder | null>(null);
  protected readonly log = signal<readonly string[]>([]);
  private running: Subscription[] = [];

  protected play({ steps, broken }: (typeof SCENES)[number]): void {
    for (const subscription of this.running) subscription.unsubscribe();
    const recorder = new Recorder(), start = performance.now(), readers = new Map<string, Subscription>();
    let number = 0;
    const write = (text: string) => this.log.update(lines => [...lines, `${((performance.now() - start) / 1000).toFixed(1)} с  ${text}`]);
    const cache = this.make()(() => defer(() => { const answer = `ответ ${++number}`; return recorder.request(answer, 500, number === broken ? new Error('503') : answer); }));
    this.recorder.set(recorder);
    this.log.set([]);
    this.running = steps.map(([ms, action, who = '']) => timer(ms).subscribe(() => {
      if (action === 'устарело') { write('на сервере всё изменилось'); cache.expire(); return; }
      if (action === 'забыть') { write('кэш забыл всё'); cache.forget(); return; }
      if (action === 'уходит') { write(`${who} уходит`); readers.get(who)?.unsubscribe(); return; }
      try {
        const reader = cache.read('курс').subscribe({ next: text => write(`${who}: ${text}`), error: (error: Error) => write(`${who}: отказ ${error.message}`) });
        readers.set(who, reader);
        this.running.push(reader);
      } catch (error) { write((error as Error).message); }
    }));
  }
}

@Component({
  selector: 'lesson-preview',
  imports: [CacheScenes, Desk],
  template: `
    <section class="preview"><h2>Разобранный пример: Map и shareReplay</h2><cache-scenes [make]="simple" /></section>
    <section class="preview"><h2>Ваш ReadCache, свежесть одна секунда</h2><cache-scenes [make]="own" /></section>
    <section class="preview">
      <h2>Стол дежурного</h2>
      @if (opened()) {
        <issue-desk />
        <details open><summary>Запросов: {{ requests.lines().length }}</summary><pre class="preview-log">{{ requests.lines().slice(0, 12).join('\\n') }}</pre></details>
      } @else { <button type="button" (click)="opened.set(true)">Открыть. Нужен practice:api</button> }
    </section>
  `,
  styles: 'details { margin-top: 16px; }',
})
export class Preview {
  protected readonly requests = inject(RequestLog);
  protected readonly opened = signal(false);
  protected readonly simple = (load: (key: string) => Observable<string>): Cache => {
    const cache = new SimpleCache(load);
    return { read: key => cache.read(key), expire: () => cache.forget(), forget: () => cache.forget() };
  };
  protected readonly own = (load: (key: string) => Observable<string>): Cache => {
    const cache = new ReadCache(load, { fresh: 1000, limit: 10 });
    return { read: key => cache.read(key).pipe(map(({ kind, value }) => `${kind} — ${value}`)), expire: () => cache.expire(), forget: () => cache.forget() };
  };
}
