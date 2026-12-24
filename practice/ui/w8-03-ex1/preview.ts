// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w8-03
import { type ApplicationConfig, Component } from '@angular/core';
import { provideRouter, RouterLink, RouterOutlet, withComponentInputBinding } from '@angular/router';
import { exampleRoutes } from './example';
import { routes } from './routes';

export const config: ApplicationConfig = {
  providers: [provideRouter([...exampleRoutes, ...routes], withComponentInputBinding())],
};

@Component({
  selector: 'lesson-preview',
  imports: [RouterLink, RouterOutlet],
  template: `
    <nav class="preview">
      <p class="label">Следите за адресной строкой и пользуйтесь кнопками «Назад» и «Обновить»</p>
      <a routerLink="/books">Разобранный пример</a> <a routerLink="/issues">Ваши страницы</a> <a routerLink="/nowhere">Неизвестный адрес</a>
    </nav>
    <main class="preview"><router-outlet /></main>
  `,
  styles: `nav a { margin-right: 20px; }`,
})
export class Preview {}
