// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w9-04, рядом — npm.cmd run practice:api
import { Component } from '@angular/core';
import { RaceExample } from './example';
import { SearchPage } from './search-page';

@Component({
  selector: 'lesson-preview',
  imports: [RaceExample, SearchPage],
  template: `
    <section class="preview"><h2>Разобранный пример</h2><race-example /></section>
    <section class="preview"><search-page /></section>
    <p>Режим сервера меняется на <a href="http://127.0.0.1:8080" target="_blank">пульте</a>. Для поиска полезна «Случайная задержка».</p>
  `,
})
export class Preview {}
