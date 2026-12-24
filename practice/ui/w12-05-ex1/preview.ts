// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w12-05, рядом — npm.cmd run practice:api
import { provideHttpClient } from '@angular/common/http';
import { type ApplicationConfig, Component } from '@angular/core';
import { OverlayProbe } from './example';
import { IssueBoard } from './issue-board';

export const config: ApplicationConfig = { providers: [provideHttpClient()] };

@Component({
  selector: 'lesson-preview',
  imports: [IssueBoard, OverlayProbe],
  template: `
    <section class="preview"><issue-board /></section>
    <section class="preview"><h2>Разобранный пример: слой у кнопки</h2><overlay-probe /></section>
  `,
})
export class Preview {}
