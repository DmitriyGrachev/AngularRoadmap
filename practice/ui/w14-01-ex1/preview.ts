// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w14-01
import { provideHttpClient } from '@angular/common/http';
import { type ApplicationConfig, Component, signal } from '@angular/core';
import { firstValueFrom, from, fromEvent, type Observable, type Subscription, takeUntil } from 'rxjs';
import { inBatches } from './example';
import { loadEach, loadInOrder, mapConcurrent } from './pool';
import { RealServer } from './real-server';
import { Recorder, TimeLine } from './timeline';

export const config: ApplicationConfig = { providers: [provideHttpClient()] };

/** Семь выдуманных запросов. Второй втрое дольше остальных. */
const TIMES = [400, 1500, 500, 400, 600, 500, 400], ITEMS = TIMES.map((_, index) => 'АБВГДЕЖ'[index]);

const SCENES: Record<string, { title: string; play: (server: Recorder) => Observable<unknown> }> = {
  batches: { title: 'Разобранный пример: пачками по три', play: server => from(inBatches(ITEMS, 3, item => firstValueFrom(request(server, item)))) },
  promise: { title: 'mapConcurrent, предел три', play: server => from(mapConcurrent(ITEMS, 3, (item, _, signal) => abortable(server, item, signal))) },
  stop: { title: 'mapConcurrent: третий запрос отказал', play: server => from(mapConcurrent(ITEMS, 3, (item, _, signal) => abortable(server, item, signal, 'В'))) },
  order: { title: 'loadInOrder, предел три', play: server => loadInOrder(ITEMS, 3, item => request(server, item)) },
  each: { title: 'loadEach: два отказа', play: server => loadEach(ITEMS, 3, item => request(server, item, 'ВД')) },
};

function request(server: Recorder, item: string, broken = ''): Observable<string> {
  return server.request(item, TIMES[ITEMS.indexOf(item)], broken.includes(item) ? new Error('503') : item.toLowerCase());
}
/** Promise сам не отменяется, поэтому запрос слушает сигнал. */
function abortable(server: Recorder, item: string, signal: AbortSignal, broken = ''): Promise<string> {
  return firstValueFrom(request(server, item, broken).pipe(takeUntil(fromEvent(signal, 'abort'))));
}

interface Played { recorder: Recorder; log: () => string[]; subscription: Subscription | null }

@Component({
  selector: 'lesson-preview',
  imports: [RealServer, TimeLine],
  template: `
    @for (scene of scenes; track scene.name) {
      <section class="preview">
        <h2>{{ scene.title }}</h2>
        <button type="button" (click)="play(scene.name)">Проиграть</button>
        @if (played()[scene.name]; as run) {
          <button type="button" (click)="run.subscription?.unsubscribe()">Уйти со страницы</button>
          <time-line [marks]="run.recorder.marks()" />
          <pre class="preview-log">{{ run.log().join('\\n') || 'Пока ничего не пришло' }}</pre>
        }
      </section>
    }
    <section class="preview"><h2>Настоящий сервер</h2><real-server /></section>
  `,
})
export class Preview {
  protected readonly scenes = Object.entries(SCENES).map(([name, { title }]) => ({ name, title }));
  protected readonly played = signal<Record<string, Played>>({});

  protected play(name: string): void {
    const recorder = new Recorder(), log = signal<string[]>([]), start = performance.now();
    const write = (text: string) => log.update(lines => [...lines, `${((performance.now() - start) / 1000).toFixed(1)} с  ${text}`]);
    let subscription: Subscription | null = null;
    try {
      subscription = SCENES[name].play(recorder).subscribe({ next: value => write(JSON.stringify(value, (_, part) => part instanceof Error ? part.message : part)), error: (error: Error) => write(`отказ: ${error.message}`), complete: () => write('конец') });
    } catch (error) { write((error as Error).message); }
    this.played.update(played => ({ ...played, [name]: { recorder, log, subscription } }));
  }
}
