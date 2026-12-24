// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w15-02
import { type ApplicationConfig, Component } from '@angular/core';
import { provideRouter, RouterLink, RouterOutlet } from '@angular/router';
import { routes } from './routes';

@Component({ selector: 'start-page', template: `<p>Отсюда удобно проверять кнопку «Назад».</p>` })
class StartPage {}

export const config: ApplicationConfig = { providers: [provideRouter([{ path: '', pathMatch: 'full', component: StartPage }, ...routes])] };

@Component({
  selector: 'lesson-preview',
  imports: [RouterLink, RouterOutlet],
  template: `
    <nav class="preview">
      <p class="label">Следите за адресной строкой и кнопками «Назад» и «Вперёд»</p>
      <a routerLink="/">Начало</a>
      <a routerLink="/catalog">Каталог</a>
      <a routerLink="/catalog" [queryParams]="{ kind: ['phone', 'laptop'], sort: 'cheap', compare: ['phone-1a', 'phone-2a'] }">Телефоны и ноутбуки</a>
      <a routerLink="/catalog" [queryParams]="{ kind: ['phone', 'fax', 'phone'], sort: 'random', page: '1e2', q: ' сигма ', compare: 'phone-1a' }">Испорченная ссылка</a>
    </nav>
    <main class="preview"><router-outlet /></main>
  `,
  styles: 'nav a { margin-right: 20px; }',
})
export class Preview {}
