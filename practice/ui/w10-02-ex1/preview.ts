// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w10-02
import { Component, signal } from '@angular/core';
import { concat, map, merge, type Observable, of, take, tap, timer } from 'rxjs';
import { OperatorsExample } from './example';
import type { Issue, Person } from './models';
import { exportRequests, loadIssuePage, saveInOrder, saveOnClick, visibleIssues } from './streams';
import { Recorder, TimeLine } from './timeline';

const ISSUES: readonly Issue[] = [{ id: '1', title: 'Не приходит письмо', authorId: 'ivan' }, { id: '2', title: 'Письмо с пустой темой', authorId: 'olga' }, { id: '3', title: 'Долгий отчёт', authorId: 'ivan' }];
/** Каждая сцена вызывает одну вашу функцию с выдуманными запросами. */
const SCENES: Record<string, (recorder: Recorder) => Observable<unknown>> = {
  loadIssuePage: server => loadIssuePage('1', {
    issue: () => server.request('заявка', 600, ISSUES[0]),
    author: () => server.request<Person>('автор', 700, new Error('сбой')),
    comments: () => server.request<readonly string[]>('комментарии', 900, ['Проверяю почту']),
  }),
  visibleIssues: server => visibleIssues(
    server.request('заявки', 400, ISSUES),
    timer(1000).pipe(map(() => 'письм'), tap(text => server.point(`текст «${text}»`))),
    server.request<ReadonlySet<string>>('отметки', 1800, new Set(['2'])),
  ).pipe(map(issues => issues.map(issue => issue.title))),
  exportRequests: server => exportRequests(
    timer(900, 900).pipe(take(2), tap(() => server.point('выгрузить'))),
    concat(of('все'), timer(1300).pipe(map(() => 'открытые'), tap(filter => server.point(`фильтр: ${filter}`)))),
  ),
  saveOnClick: server => {
    let attempt = 0;
    const clicks$ = merge(timer(0), timer(300), timer(500), timer(1300)).pipe(tap(() => server.point('нажатие')));
    return saveOnClick(clicks$, () => server.request('запись', 900, ++attempt === 1 ? new Error('сбой') : 'готово'));
  },
  saveInOrder: server => saveInOrder(
    timer(0, 200).pipe(take(3), map(index => ['тема', 'статус', 'срок'][index]), tap(change => server.point(change))),
    change => server.request(`запись: ${change}`, 700, change === 'статус' ? new Error('сбой') : 'готово'),
  ),
};

@Component({
  selector: 'lesson-preview',
  imports: [OperatorsExample, TimeLine],
  template: `
    <section class="preview"><h2>Разобранный пример</h2><operators-example /></section>
    @for (scene of scenes; track scene.name) {
      <section class="preview">
        <h2>{{ scene.name }}</h2>
        <button type="button" (click)="play(scene.name)">Проиграть</button>
        @if (played()[scene.name]; as run) {
          <time-line [marks]="run.recorder.marks()" />
          <pre class="preview-log">{{ run.log().join('\\n') || 'Пока ничего не пришло' }}</pre>
        }
      </section>
    }
  `,
})
export class Preview {
  protected readonly scenes = Object.keys(SCENES).map(name => ({ name }));
  protected readonly played = signal<Record<string, { recorder: Recorder; log: () => string[] }>>({});

  protected play(name: string): void {
    const recorder = new Recorder(), log = signal<string[]>([]), from = performance.now();
    const write = (text: string) => log.update(lines => [...lines, `${((performance.now() - from) / 1000).toFixed(1)} с  ${text}`]);
    try {
      SCENES[name](recorder).subscribe({ next: value => write(JSON.stringify(value)), error: (error: Error) => write(`ошибка потока: ${error.message}`), complete: () => write('конец') });
    } catch (error) { write((error as Error).message); }
    this.played.update(played => ({ ...played, [name]: { recorder, log } }));
  }
}
