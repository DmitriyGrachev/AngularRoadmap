// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w12-04, рядом — npm.cmd run practice:api
import { provideHttpClient } from '@angular/common/http';
import { type ApplicationConfig, Component } from '@angular/core';
import { DialogProbe } from './example';
import { provideIcons } from './icons';
import { IssueQueue } from './issue-queue';

export const config: ApplicationConfig = { providers: [provideHttpClient(), provideIcons()] };

@Component({
  selector: 'lesson-preview',
  imports: [DialogProbe, IssueQueue],
  template: `
    <section class="preview"><issue-queue /></section>
    <section class="preview"><h2>Разобранный пример: ответы окна и уведомления</h2><dialog-probe /></section>
    <p>Удалённые заявки возвращает кнопка «Вернуть исходные данные» на <a href="http://127.0.0.1:8080" target="_blank">пульте</a>.</p>
  `,
})
export class Preview {}
