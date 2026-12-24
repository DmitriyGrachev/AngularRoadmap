// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w12-01
import { Component } from '@angular/core';
import { IssueBoard } from './board';
import { GridProbe } from './example';

@Component({
  selector: 'lesson-preview',
  imports: [GridProbe, IssueBoard],
  template: `
    <section class="preview"><issue-board /></section>
    <section class="preview"><h2>Разобранный пример: сетка и окно</h2><grid-probe /></section>
  `,
})
export class Preview {}
