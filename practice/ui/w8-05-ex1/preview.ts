// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w8-05
import { type ApplicationConfig, Component } from '@angular/core';
import { provideRouter, RouterLink, RouterOutlet, withComponentInputBinding } from '@angular/router';
import { DeliveryExample } from './example';
import { WorkspacePage } from './workspace-page';

@Component({ selector: 'about-page', template: `<p>Другая страница. Вернитесь и посмотрите, что сохранилось.</p>` })
export class AboutPage {}

export const config: ApplicationConfig = {
  providers: [
    provideRouter([
      { path: 'example', component: DeliveryExample },
      { path: 'issues', component: WorkspacePage },
      { path: 'about', component: AboutPage },
      { path: '**', redirectTo: 'issues' },
    ], withComponentInputBinding()),
  ],
};

@Component({
  selector: 'lesson-preview',
  imports: [RouterLink, RouterOutlet],
  template: `
    <nav class="preview">
      <a routerLink="/example">Разобранный пример</a> <a routerLink="/issues">Ваша страница</a> <a routerLink="/about">Другая страница</a>
    </nav>
    <div class="preview"><router-outlet /></div>
  `,
  styles: `nav a { margin-right: 20px; }`,
})
export class Preview {}
