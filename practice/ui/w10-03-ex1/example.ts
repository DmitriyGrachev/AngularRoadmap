import { HttpErrorResponse, type HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Component, inject, Injectable, signal } from '@angular/core';
import { tap } from 'rxjs';

interface Entry { text: string; status: number; ms: number }

/** Журнал запросов этой вкладки. */
@Injectable({ providedIn: 'root' })
export class NetworkLog {
  private readonly list = signal<readonly Entry[]>([]);
  readonly entries = this.list.asReadonly();

  add(entry: Entry): void { this.list.update(entries => [entry, ...entries].slice(0, 8)); }
}

/** Измеряет каждый запрос. Ни сервисы, ни страницы об этом не знают. */
export const measure: HttpInterceptorFn = (request, next) => {
  const log = inject(NetworkLog);
  let started = 0;
  const write = (status: number) => log.add({ text: `${request.method} ${request.urlWithParams}`, status, ms: Math.round(performance.now() - started) });
  return next(request).pipe(tap({
    subscribe: () => { started = performance.now(); },
    next: event => { if (event instanceof HttpResponse) write(event.status); },
    error: (error: unknown) => write(error instanceof HttpErrorResponse ? error.status : 0),
  }));
};

@Component({
  selector: 'network-log',
  template: `
    <table>
      <thead><tr><th>Запрос</th><th>Статус</th><th>Время</th></tr></thead>
      <tbody>
        @for (entry of log.entries(); track entry) { <tr><td>{{ entry.text }}</td><td>{{ entry.status || 'нет ответа' }}</td><td>{{ entry.ms }} мс</td></tr> }
        @empty { <tr><td colspan="3">Запросов ещё не было</td></tr> }
      </tbody>
    </table>
  `,
})
export class NetworkLogTable {
  protected readonly log = inject(NetworkLog);
}
