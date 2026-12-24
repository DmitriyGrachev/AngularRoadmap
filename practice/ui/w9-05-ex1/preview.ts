// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w9-05, рядом — npm.cmd run practice:api
import { type ApplicationConfig, Component } from '@angular/core';
import { provideRouter, RouterLink, RouterOutlet, withComponentInputBinding } from '@angular/router';
import { SlideExample } from './example';
import { routes } from './routes';

export const config: ApplicationConfig = {
  providers: [provideRouter([{ path: 'example', component: SlideExample }, ...routes], withComponentInputBinding())],
};

@Component({
  selector: 'lesson-preview',
  imports: [RouterLink, RouterOutlet],
  template: `
    <nav class="preview"><a routerLink="/example" [queryParams]="{ number: 7 }">Разобранный пример</a> <a routerLink="/issues">Ваша страница</a></nav>
    <div class="preview"><router-outlet /></div>
    <p>Режим сервера меняется на <a href="http://127.0.0.1:8080" target="_blank">пульте</a>.</p>
  `,
  styles: `nav a { margin-right: 20px; }`,
})
export class Preview {}
