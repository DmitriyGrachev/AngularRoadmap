// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w10-03, рядом — npm.cmd run practice:api
import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { type ApplicationConfig, Component, inject, signal } from '@angular/core';
import type { Observable, Subscription } from 'rxjs';
import { BACKGROUND, Busy } from './busy';
import { measure, NetworkLogTable } from './example';
import { interceptors } from './interceptors';

export const config: ApplicationConfig = {
  providers: [provideHttpClient(withInterceptors([...interceptors, measure]))],
};

@Component({
  selector: 'lesson-preview',
  imports: [NetworkLogTable],
  template: `
    <div class="bar" [class.on]="busy.active()" role="status">{{ busy.active() ? 'Ждём ответа сервера…' : '' }}</div>
    <section class="preview">
      <h2>Запросы</h2>
      <button type="button" (click)="send(read())">Список</button>
      <button type="button" (click)="send(read('slow'))">Медленный список</button>
      <button type="button" (click)="work?.unsubscribe()">Отменить последний</button>
      <button type="button" (click)="send(background())">Медленно в фоне</button>
      <button type="button" (click)="send(create())">Создать заявку</button>
      <p class="result">{{ result() }}</p>
      <p>Режим «каждый второй с отказом» включается на <a href="http://127.0.0.1:8080" target="_blank">пульте</a>.</p>
    </section>
    <section class="preview"><h2>Разобранный пример: журнал</h2><network-log /></section>
  `,
})
export class Preview {
  protected readonly busy = inject(Busy);
  protected readonly result = signal('Нажмите кнопку.');
  protected work?: Subscription;
  private readonly http = inject(HttpClient);

  protected read(scenario = '') { return this.http.get('/api/issues', { params: { size: 1, ...(scenario ? { scenario } : {}) } }); }
  protected background() { return this.http.get('/api/summary', { params: { scenario: 'slow' }, context: new HttpContext().set(BACKGROUND, true) }); }
  protected create() { return this.http.post('/api/issues', { title: `Заявка ${new Date().toLocaleTimeString('ru')}`, description: '', priority: 'LOW' }); }

  protected send(request$: Observable<unknown>): void {
    this.result.set('Отправили.');
    this.work = request$.subscribe({ next: () => this.result.set('Готово.'), error: (error: Error) => this.result.set(`Отказ: ${error.message}`) });
  }
}
