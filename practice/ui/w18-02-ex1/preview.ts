// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w18-02
import { HttpClient, HttpErrorResponse, type HttpInterceptorFn, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { type ApplicationConfig, Component, DestroyRef, inject, Injectable, provideAppInitializer, signal } from '@angular/core';
import { catchError, of, switchMap, tap } from 'rxjs';
import { BusyColleague } from './colleague';
import { FIELD_NAMES, type Field, type Issue } from './issue';
import { IssueApi } from './issue-api';
import { IssueEditor } from './issue-editor';

const ID = 'ISS-032';

/** Правки, которые ушли на сервер, новое сверху. */
@Injectable({ providedIn: 'root' })
class Wire {
  readonly lines = signal<readonly string[]>([]);
  add(line: string): void { this.lines.update(lines => [line, ...lines].slice(0, 10)); }
}
const watched: HttpInterceptorFn = (request, next) => {
  if (request.method !== 'PATCH') return next(request);
  const wire = inject(Wire), { version, ...changes } = request.body as Record<string, unknown>, what = Object.keys(changes).map(field => FIELD_NAMES[field as Field]).join(', ');
  const told = (outcome: string) => wire.add(`PATCH от версии ${version ?? '—'}: ${what} → ${outcome}`);
  return next(request).pipe(tap({
    next: event => { if (event instanceof HttpResponse) told(`200, стала ${(event.body as Issue).version ?? '—'}`); },
    error: (error: HttpErrorResponse) => told(`${error.status}${error.status === 409 ? `, на сервере уже ${error.error?.current?.version ?? '—'}` : ''}`),
  }));
};

/** После занятия w18-03 сервер отвечает только вошедшим, поэтому страница входит сама. До него это ничему не мешает. */
function signIn() {
  const http = inject(HttpClient), nobody = catchError(() => of(null));
  return http.get('/api/session').pipe(nobody, switchMap(() => http.post('/api/session', { login: 'olga', password: 'olga123' })), nobody);
}
export const config: ApplicationConfig = { providers: [provideHttpClient(withInterceptors([watched])), provideAppInitializer(signIn)] };

@Component({
  selector: 'lesson-preview',
  imports: [IssueEditor, BusyColleague],
  template: `
    <section class="preview">
      <h2>Заявка ${ID}</h2>
      @if (issue(); as issue) {
        @if (issue.version === undefined) { <p class="failed">Сервер не присылает version. Сначала сделайте Java-часть занятия.</p> }
        <div class="windows">
          <issue-editor [issue]="issue" />
          <busy-colleague [issueId]="issue.id" />
        </div>
        <label class="live"><input type="checkbox" [checked]="live()" (change)="listen()" /> Страница слушает события сервера и перечитывает заявку</label>
      } @else { <p>{{ trouble() || 'Загружаем…' }}</p> }
      @if (wire.lines().length) { <pre class="preview-log">{{ wire.lines().join('\\n') }}</pre> }
    </section>
  `,
})
export class Preview {
  private readonly api = inject(IssueApi);
  protected readonly wire = inject(Wire);
  protected readonly issue = signal<Issue | null>(null);
  protected readonly trouble = signal('');
  protected readonly live = signal(false);
  private source: EventSource | null = null;

  constructor() {
    this.reread();
    inject(DestroyRef).onDestroy(() => this.source?.close());
  }

  protected listen(): void {
    this.live.update(live => !live);
    this.source?.close();
    this.source = null;
    if (!this.live()) return;
    this.source = new EventSource('/api/events');
    this.source.addEventListener('issue', () => this.reread());
    this.reread();
  }

  private reread(): void {
    this.api.one(ID).subscribe({ next: issue => this.issue.set(issue), error: () => this.trouble.set('Сервер не отвечает. Нужен practice:spring.') });
  }
}
