// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w8-04
import { type ApplicationConfig, Component } from '@angular/core';
import { provideRouter, RouterLink, RouterOutlet, withComponentInputBinding, withRouterConfig } from '@angular/router';
import { exampleRoutes } from './example';
import { routes } from './routes';

export const config: ApplicationConfig = {
  providers: [
    provideRouter(
      [...exampleRoutes, ...routes],
      withComponentInputBinding(),
      withRouterConfig({ paramsInheritanceStrategy: 'always' }),
    ),
  ],
};

@Component({
  selector: 'lesson-preview',
  imports: [RouterLink, RouterOutlet],
  template: `
    <nav class="preview">
      <p class="label">Следите за адресной строкой и вкладкой Network</p>
      <a routerLink="/library">Разобранный пример</a> <a routerLink="/issues">Ваши страницы</a>
      <a routerLink="/admin">Управление</a> <a routerLink="/login">Вход</a>
    </nav>
    <div class="preview"><router-outlet /></div>
  `,
  styles: `nav a { margin-right: 20px; }`,
})
export class Preview {}
