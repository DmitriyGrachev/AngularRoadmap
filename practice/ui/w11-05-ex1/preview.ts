// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w11-05, рядом — npm.cmd run practice:api
import { provideHttpClient } from '@angular/common/http';
import { type ApplicationConfig, Component } from '@angular/core';
import { provideRouter, RouterOutlet, withComponentInputBinding } from '@angular/router';
import { ProfileForm } from './example';
import { routes } from './routes';

export const config: ApplicationConfig = { providers: [provideRouter(routes, withComponentInputBinding()), provideHttpClient()] };

@Component({
  selector: 'lesson-preview',
  imports: [ProfileForm, RouterOutlet],
  template: `
    <section class="preview"><router-outlet /></section>
    <section class="preview"><h2>Разобранный пример: загрузка поверх набранного</h2><profile-form /></section>
  `,
})
export class Preview {}
