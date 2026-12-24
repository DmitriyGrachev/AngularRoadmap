// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w10-04, рядом — npm.cmd run practice:api
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { type ApplicationConfig, Component } from '@angular/core';
import { provideRouter, RouterOutlet, withComponentInputBinding } from '@angular/router';
import { CookieExample } from './example';
import { routes } from './routes';
import { sessionExpired } from './session-expired';

export const config: ApplicationConfig = {
  providers: [provideRouter(routes, withComponentInputBinding()), provideHttpClient(withInterceptors([sessionExpired]))],
};

@Component({
  selector: 'lesson-preview',
  imports: [CookieExample, RouterOutlet],
  template: `
    <section class="preview"><router-outlet /></section>
    <section class="preview"><h2>Разобранный пример: cookie глазами кода</h2><cookie-example /></section>
    <p>Учётные записи: olga / olga123 — администратор, ivan / ivan123 — сотрудник. Завершить все входы можно на <a href="http://127.0.0.1:8080" target="_blank">пульте</a>.</p>
  `,
})
export class Preview {}
