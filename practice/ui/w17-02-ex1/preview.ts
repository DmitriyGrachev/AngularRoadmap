// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w17-02
import { registerLocaleData } from '@angular/common';
import { type HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import localeRu from '@angular/common/locales/ru';
import { type ApplicationConfig, Component, inject, Injectable, LOCALE_ID, signal } from '@angular/core';
import { switchMap, timer } from 'rxjs';
import { LateRefusal } from './example';
import { PurchasePage } from './purchase-page';

registerLocaleData(localeRu);

/** Что ушло на сервер, новое сверху, и сколько ждать ответа. */
@Injectable({ providedIn: 'root' })
class Wire {
  readonly later = signal(false);
  readonly lines = signal<readonly string[]>([]);
}
const watched: HttpInterceptorFn = (request, next) => {
  const wire = inject(Wire);
  if (request.method !== 'PUT') return next(request);
  wire.lines.update(lines => [JSON.stringify(request.body), ...lines]);
  return wire.later() ? timer(5000).pipe(switchMap(() => next(request))) : next(request);
};
export const config: ApplicationConfig = { providers: [provideHttpClient(withInterceptors([watched])), { provide: LOCALE_ID, useValue: 'ru' }] };

@Component({
  selector: 'lesson-preview',
  imports: [LateRefusal, PurchasePage],
  template: `
    <section class="preview">
      <h2>Закупка</h2>
      <label class="later"><input type="checkbox" (change)="wire.later.set($any($event.target).checked)" /> Отвечать на сохранение через 5 секунд</label>
      <purchase-page />
      @if (wire.lines().length) { <details><summary>Сохранений: {{ wire.lines().length }}</summary><pre class="preview-log">{{ wire.lines().slice(0, 6).join('\\n') }}</pre></details> }
    </section>
    <section class="preview"><h2>Разобранный пример: чья это ошибка</h2><late-refusal /></section>
  `,
})
export class Preview {
  protected readonly wire = inject(Wire);
}
