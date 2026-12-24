// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w12-03, рядом — npm.cmd run practice:api
import { provideHttpClient } from '@angular/common/http';
import { type ApplicationConfig, Component } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { provideRouter, RouterOutlet, withComponentInputBinding } from '@angular/router';
import { TableProbe } from './example';
import { RussianPaginator } from './paginator-ru';
import { routes } from './routes';

export const config: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(),
    // Подписи всех листалок приложения — из одного класса.
    { provide: MatPaginatorIntl, useClass: RussianPaginator },
  ],
};

@Component({
  selector: 'lesson-preview',
  imports: [RouterOutlet, TableProbe],
  template: `
    <section class="preview"><router-outlet /></section>
    <section class="preview"><h2>Разобранный пример: вся таблица в браузере</h2><table-probe /></section>
  `,
})
export class Preview {}
