// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w7-04
import { registerLocaleData } from '@angular/common';
import localeRu from '@angular/common/locales/ru';
import { type ApplicationConfig, Component, DestroyRef, inject, LOCALE_ID, signal } from '@angular/core';
import { PipesExample } from './example';
import { IssueLine } from './issue-line';
import { ISSUES } from './issues';

// Русские даты и числа для всего приложения: данные языка плюс его имя.
registerLocaleData(localeRu);
export const config: ApplicationConfig = { providers: [{ provide: LOCALE_ID, useValue: 'ru' }] };

@Component({
  selector: 'lesson-preview',
  imports: [IssueLine, PipesExample],
  template: `
    <section class="preview"><p class="label">Разобранный пример</p><pipes-example /></section>
    <section class="preview">
      <p class="label">Ваш компонент. Часы страницы идут: через минуту первая подпись изменится сама</p>
      @for (issue of issues; track issue.title) {
        <issue-line [issue]="issue" [now]="now()" />
      }
      <div class="night"><issue-line [issue]="issues[1]" [now]="now()" /></div>
    </section>
  `,
  styles: `.night { --line-accent: #ffc773; margin-top: 16px; padding: 12px; border-radius: 8px; background: #17242d; color: #e8edef; }`,
})
export class Preview {
  readonly issues = ISSUES;
  readonly now = signal(Date.now());

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 10_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
