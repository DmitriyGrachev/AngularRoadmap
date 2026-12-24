// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w11-03, рядом — npm.cmd run practice:api
import { provideHttpClient } from '@angular/common/http';
import { type ApplicationConfig, Component } from '@angular/core';
import { provideRouter, RouterOutlet, withComponentInputBinding } from '@angular/router';
import { RetryExample } from './example';
import { routes } from './routes';

export const config: ApplicationConfig = { providers: [provideRouter(routes, withComponentInputBinding()), provideHttpClient()] };

@Component({
  selector: 'lesson-preview',
  imports: [RetryExample, RouterOutlet],
  template: `
    <section class="preview"><router-outlet /></section>
    <section class="preview"><h2>Разобранный пример: повтор записи</h2><retry-example /></section>
    <p>Режим «Ответ на запись теряется» включают на <a href="http://127.0.0.1:8080" target="_blank">пульте</a>.</p>
  `,
})
export class Preview {}
