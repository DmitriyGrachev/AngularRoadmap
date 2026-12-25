// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w18-03
import { type HttpInterceptorFn, HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { type ApplicationConfig, Component, DestroyRef, inject, Injectable, provideAppInitializer, signal, viewChild } from '@angular/core';
import { catchError, of, switchMap, tap } from 'rxjs';
import { IssuePage } from './issue-page';
import { resumeSession } from './resume';
import { Session } from './session';

/** Что ушло на сервер и чем закончилось, новое сверху. */
@Injectable({ providedIn: 'root' })
class Wire {
  readonly lines = signal<readonly string[]>([]);
  add(line: string): void { this.lines.update(lines => [line, ...lines].slice(0, 10)); }
}
/** Стоит ближе к сети, чем resumeSession, поэтому видит и повтор. */
const watched: HttpInterceptorFn = (request, next) => {
  const wire = inject(Wire), token = request.headers.get('X-XSRF-TOKEN')?.slice(0, 6), told = (status: number) => wire.add(`${request.method} ${request.url}${token ? `, метка ${token}` : ''} → ${status}`);
  return next(request).pipe(tap({ next: event => { if (event instanceof HttpResponse) told(event.status); }, error: error => told(error.status) }));
};
function signIn() {
  const session = inject(Session);
  return session.restore().pipe(switchMap(user => user ? of(user) : session.signIn('olga', 'olga123')), catchError(() => of(null)));
}
export const config: ApplicationConfig = { providers: [provideHttpClient(withInterceptors([resumeSession, watched])), provideAppInitializer(signIn)] };

@Component({
  selector: 'lesson-preview',
  imports: [IssuePage],
  template: `
    <section class="preview">
      <h2>Заявка ISS-032</h2>
      <p>{{ session.user() ? 'Работает ' + session.user()?.name + '.' : 'Никто не вошёл. Нужен practice:spring.' }}
        <button type="button" (click)="enter('olga')">Войти как Ольга</button> <button type="button" (click)="enter('ivan')">Войти как Иван</button></p>
      <issue-page />
      <p><button type="button" class="expire" (click)="expire()">Закончить все сессии на сервере</button> Открытые заявки страница перечитывает сама каждые 10 секунд.</p>
      @if (wire.lines().length) { <pre class="preview-log">{{ wire.lines().join('\\n') }}</pre> }
    </section>
  `,
})
export class Preview {
  protected readonly session = inject(Session);
  protected readonly wire = inject(Wire);
  private readonly page = viewChild.required(IssuePage);

  constructor() {
    const timer = setInterval(() => this.page().refresh(), 10_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected enter(login: string): void { this.session.signIn(login, `${login}123`).subscribe(); }
  /** Кнопка пульта. Ответ прочитать нельзя, это другой адрес, но он и не нужен. */
  protected expire(): void { void fetch('http://127.0.0.1:8080/panel/expire', { method: 'POST', mode: 'no-cors' }); }
}
