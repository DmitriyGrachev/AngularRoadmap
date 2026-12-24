import { HttpClient, type HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';

/** Сколько заявок в каждом статусе: ответ GET /api/summary. */
interface Summary {
  OPEN: number;
  IN_PROGRESS: number;
  DONE: number;
}

@Component({
  selector: 'summary-example',
  template: `
    <p>
      <button type="button" (click)="load('/api/summary')">Посчитать</button>
      <button type="button" class="ghost" (click)="load('/api/sumary')">Адрес с опечаткой</button>
    </p>
    <p role="status">{{ message() }}</p>
  `,
})
export class SummaryExample {
  protected readonly message = signal('Нажмите кнопку и найдите запрос во вкладке Network.');
  private readonly http = inject(HttpClient);

  protected load(url: string): void {
    this.message.set('Ждём ответ…');
    const summary$ = this.http.get<Summary>(url); // только описание, запроса ещё нет
    summary$.subscribe({
      next: summary => this.message.set(`Открыто ${summary.OPEN}, в работе ${summary.IN_PROGRESS}, закрыто ${summary.DONE}.`),
      error: (failure: HttpErrorResponse) => this.message.set(`Статус ${failure.status}, тело: ${JSON.stringify(failure.error)}`),
    });
  }
}
