// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w11-04, рядом — npm.cmd run practice:api
import { provideHttpClient } from '@angular/common/http';
import { type ApplicationConfig, Component } from '@angular/core';
import { provideRouter, RouterOutlet, withComponentInputBinding } from '@angular/router';
import { ServerRefusal } from './example';
import { routes } from './routes';

export const config: ApplicationConfig = { providers: [provideRouter(routes, withComponentInputBinding()), provideHttpClient()] };

@Component({
  selector: 'lesson-preview',
  imports: [RouterOutlet, ServerRefusal],
  template: `
    <section class="preview"><router-outlet /></section>
    <section class="preview"><h2>Разобранный пример: жизнь ошибки сервера</h2><server-refusal /></section>
    <p>Как получить отказ по полю: наберите свободное название, дождитесь проверки, в другой вкладке создайте заявку с таким же названием и только потом нажмите «Создать» здесь.</p>
  `,
})
export class Preview {}
