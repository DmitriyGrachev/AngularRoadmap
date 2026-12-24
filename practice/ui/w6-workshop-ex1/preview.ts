// Готовый файл: страница практикума. Запуск: npm.cmd run practice:ui -- w6-workshop
import { Component } from '@angular/core';
import { IssueBoard } from './issue-board';

@Component({
  selector: 'lesson-preview',
  imports: [IssueBoard],
  template: `<h1>Доска заявок</h1> <issue-board />`,
})
export class Preview {}
