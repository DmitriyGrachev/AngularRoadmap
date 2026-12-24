// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w7-05
import { Component } from '@angular/core';
import { UpdatesExample } from './example';
import { NotesPage } from './notes-page';

@Component({
  selector: 'lesson-preview',
  imports: [NotesPage, UpdatesExample],
  template: `
    <section class="preview"><p class="label">Разобранный пример</p><updates-example /></section>
    <section class="preview"><p class="label">Страница, которую нужно починить</p><notes-page /></section>
  `,
})
export class Preview {}
