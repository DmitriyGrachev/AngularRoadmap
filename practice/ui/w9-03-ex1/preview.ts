// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w9-03, рядом — npm.cmd run practice:api
import { Component } from '@angular/core';
import { TitleExample } from './example';
import { IssuesPage } from './issues-page';

@Component({
  selector: 'lesson-preview',
  imports: [IssuesPage, TitleExample],
  template: `
    <section class="preview"><h2>Разобранный пример</h2><title-example /></section>
    <section class="preview"><issues-page /></section>
    <p>Режим сервера меняется на <a href="http://127.0.0.1:8080" target="_blank">пульте</a>.</p>
  `,
})
export class Preview {}
