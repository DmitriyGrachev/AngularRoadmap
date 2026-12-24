// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w6-03
import { Component } from '@angular/core';
import { BookShelf } from './example';
import { IssueList } from './issue-list';

@Component({
  selector: 'lesson-preview',
  imports: [BookShelf, IssueList],
  template: `
    <section class="preview"><p class="label">Разобранный пример</p><book-shelf /></section>
    <section class="preview"><p class="label">Ваш список</p><issue-list /></section>
  `,
})
export class Preview {}
