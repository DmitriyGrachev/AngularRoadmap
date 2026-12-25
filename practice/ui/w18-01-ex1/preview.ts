// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w18-01
import { HttpClient, type HttpInterceptorFn, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { type ApplicationConfig, Component, inject, Injectable, provideAppInitializer, signal } from '@angular/core';
import { catchError, of, switchMap, tap } from 'rxjs';
import { NewIssuePage } from './new-issue';
import { problemOf } from './problem';
import { SAMPLES } from './samples';

/** Что ушло на сервер и чем закончилось, новое сверху. */
@Injectable({ providedIn: 'root' })
class Wire {
  readonly lines = signal<readonly string[]>([]);
  add(line: string): void { this.lines.update(lines => [line, ...lines].slice(0, 8)); }
}
const watched: HttpInterceptorFn = (request, next) => {
  if (request.url !== '/api/issues') return next(request);
  const wire = inject(Wire), key = request.headers.get('Idempotency-Key')?.slice(0, 8) ?? 'нет', told = (status: number, code: string | null) => wire.add(`${request.method} ${request.url}, ключ ${key} → ${status}${code ? `, номер ${code}` : ''}`);
  return next(request).pipe(tap({ next: event => { if (event instanceof HttpResponse) told(event.status, event.headers.get('X-Request-Id')); }, error: error => told(error.status, error.headers.get('X-Request-Id')) }));
};
/** После занятия w18-03 сервер отвечает только вошедшим, поэтому страница входит сама. До него это ничему не мешает. */
function signIn() {
  const http = inject(HttpClient), nobody = catchError(() => of(null));
  return http.get('/api/session').pipe(nobody, switchMap(() => http.post('/api/session', { login: 'olga', password: 'olga123' })), nobody);
}
export const config: ApplicationConfig = { providers: [provideHttpClient(withInterceptors([watched])), provideAppInitializer(signIn)] };

@Component({
  selector: 'lesson-preview',
  imports: [NewIssuePage],
  template: `
    <section class="preview">
      <h2>Новая заявка</h2>
      <p>Нужен <code>practice:spring</code>. Режим сервера меняет <a href="http://127.0.0.1:8080/panel" target="_blank">пульт</a>.</p>
      <new-issue />
      @if (wire.lines().length) { <pre class="preview-log">{{ wire.lines().join('\\n') }}</pre> }
    </section>
    <section class="preview">
      <h2>Как problemOf понял разные ответы</h2>
      <table class="samples">
        <thead><tr><th>Что пришло</th><th>kind</th><th>Что увидит человек</th></tr></thead>
        <tbody>@for (sample of samples; track sample.title) { <tr><td>{{ sample.title }}</td><td>{{ sample.problem.kind }}, {{ sample.problem.status }}</td><td>{{ sample.problem.text || '— ничего' }}</td></tr> }</tbody>
      </table>
    </section>
  `,
})
export class Preview {
  protected readonly wire = inject(Wire);
  protected readonly samples = SAMPLES.map(({ title, error }) => ({ title, problem: problemOf(error) }));
}
