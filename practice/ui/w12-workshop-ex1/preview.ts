// Готовый файл: приложение практикума. Запуск: npm.cmd run practice:ui -- w12-workshop, рядом — npm.cmd run practice:api
import { provideHttpClient } from '@angular/common/http';
import { type ApplicationConfig, Component } from '@angular/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { provideRouter, RouterOutlet, withComponentInputBinding } from '@angular/router';
import { provideIcons } from './parts/icons';
import { RussianPaginator } from './parts/paginator-ru';
import { routes } from './routes';

export const config: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(),
    provideIcons(),
    { provide: MatPaginatorIntl, useClass: RussianPaginator },
    { provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { appearance: 'outline' } },
  ],
};

@Component({
  selector: 'lesson-preview',
  imports: [RouterOutlet],
  template: `<section class="preview"><router-outlet /></section>`,
})
export class Preview {}
