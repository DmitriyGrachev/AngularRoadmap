// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w9-01, рядом — npm.cmd run practice:api
import { Component, inject, signal } from '@angular/core';
import type { Observable } from 'rxjs';
import { SummaryExample } from './example';
import { explain } from './explain';
import { IssueApi } from './issue-api';

@Component({
  selector: 'lesson-preview',
  imports: [SummaryExample],
  template: `
    <section class="preview">
      <h2>Разобранный пример</h2>
      <summary-example />
    </section>
    <section class="preview">
      <h2>Ваш IssueApi</h2>
      <p class="calls">
        @for (call of calls; track call.title) {
          <button type="button" class="ghost" (click)="run(call.title, call.start)">{{ call.title }}</button>
        }
      </p>
      <p role="status">{{ message() }}</p>
      <pre>{{ answer() }}</pre>
    </section>
  `,
  styles: `.calls { display: flex; flex-wrap: wrap; gap: 8px; } .calls button { margin: 0; } pre { max-height: 340px; overflow: auto; padding: 12px; background: #f1f4f8; white-space: pre-wrap; }`,
})
export class Preview {
  private readonly api = inject(IssueApi);
  protected readonly message = signal('Каждая кнопка вызывает один метод.');
  protected readonly answer = signal('');

  protected readonly calls: { title: string; start: () => Observable<unknown> }[] = [
    { title: 'Первая страница', start: () => this.api.list({ page: 0 }) },
    { title: 'Открытые, «форм»', start: () => this.api.list({ page: 0, status: 'OPEN', q: ' форм ' }) },
    { title: 'Страница −1', start: () => this.api.list({ page: -1 }) },
    { title: 'ISS-001', start: () => this.api.get('ISS-001') },
    { title: 'Нет такой', start: () => this.api.get('ISS-1/2') },
    { title: 'Создать', start: () => this.api.create({ title: `Проверка связи ${new Date().toLocaleTimeString('ru')}`, description: '', priority: 'LOW' }) },
    { title: 'Создать с коротким названием', start: () => this.api.create({ title: 'я', description: '', priority: 'LOW' }) },
    { title: 'Закрыть ISS-001', start: () => this.api.changeStatus('ISS-001', 'DONE') },
  ];

  protected run(title: string, start: () => Observable<unknown>): void {
    this.message.set(`${title}: ждём ответ…`);
    this.answer.set('');
    try {
      start().subscribe({
        next: answer => { this.message.set(`${title}: готово`); this.answer.set(JSON.stringify(answer, null, 2)); },
        error: (failure: unknown) => this.message.set(`${title}: ${explain(failure)}`),
      });
    } catch (error) { this.message.set(String(error)); }
  }
}
