// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w6-04
import { Component } from '@angular/core';
import { ReadingList } from './example';
import { IssuePanel } from './issue-panel';

@Component({
  selector: 'lesson-preview',
  imports: [IssuePanel, ReadingList],
  template: `
    <section class="preview"><p class="label">Разобранный пример</p><reading-list /></section>
    <section class="preview"><p class="label">Ваша панель</p><issue-panel /></section>
  `,
})
export class Preview {}
