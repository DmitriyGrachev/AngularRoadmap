// Готовый файл: тридцать настоящих запросов и один срочный. Нужен запущенный practice:api.
import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { catchError, EMPTY, merge, type Observable, timer, switchMap } from 'rxjs';
import { loadEach } from './pool';
import { Recorder, TimeLine } from './timeline';

const IDS = Array.from({ length: 30 }, (_, index) => `ISS-${String(index + 1).padStart(3, '0')}`);

@Component({
  selector: 'real-server',
  imports: [TimeLine],
  template: `
    <button type="button" (click)="play(all)">Тридцать сразу</button>
    <button type="button" (click)="play(three)">Вашей loadEach, по три</button>
    @if (error()) { <p class="notice">{{ error() }}</p> }
    @if (run(); as current) {
      <p>Готово: {{ count('готово') }}, отказов: {{ count('отказ') }}. {{ urgent() }}</p>
      <time-line [marks]="urgentMarks()" [scale]="scale()" />
      <time-line dense [marks]="readMarks()" [scale]="scale()" />
    }
  `,
})
export class RealServer {
  private readonly http = inject(HttpClient);
  protected readonly run = signal<Recorder | null>(null);
  protected readonly error = signal('');
  private readonly marks = computed(() => this.run()?.marks() ?? []);
  protected readonly urgentMarks = computed(() => this.marks().filter(mark => mark.name === 'срочный'));
  protected readonly readMarks = computed(() => this.marks().filter(mark => mark.name !== 'срочный'));
  protected readonly scale = computed(() => Math.max(1500, this.run()?.last() ?? 0) * 1.05);
  protected readonly urgent = computed(() => {
    const [mark] = this.urgentMarks();
    if (!mark) return '';
    return mark.end === null ? 'Срочный запрос ждёт…' : `Срочный запрос: ${mark.outcome}, ${((mark.end - mark.start) / 1000).toFixed(1)} с.`;
  });

  protected readonly all = (read: (id: string) => Observable<unknown>) => merge(...IDS.map(id => read(id).pipe(catchError(() => EMPTY))));
  protected readonly three = (read: (id: string) => Observable<unknown>) => loadEach(IDS, 3, read);

  protected count(outcome: string): number { return this.readMarks().filter(mark => mark.outcome === outcome).length; }

  protected play(way: (read: (id: string) => Observable<unknown>) => Observable<unknown>): void {
    const recorder = new Recorder();
    this.run.set(recorder);
    this.error.set('');
    try {
      way(id => recorder.watch(id, this.http.get(`/api/issues/${id}`))).subscribe();
      // Человек нажал «Сохранить» через полсекунды после открытия страницы.
      timer(500).pipe(switchMap(() => recorder.watch('срочный', this.http.get('/api/summary'))), catchError(() => EMPTY)).subscribe();
    } catch (error) { this.error.set((error as Error).message); }
  }
}
