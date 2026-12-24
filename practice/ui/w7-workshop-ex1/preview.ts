// Готовый файл: страница практикума. Запуск: npm.cmd run practice:ui -- w7-workshop
import { Component } from '@angular/core';
import { IssueScreen } from './issue-screen';

@Component({
  selector: 'lesson-preview',
  imports: [IssueScreen],
  template: `<h1>Заявки</h1> <issue-screen />`,
})
export class Preview {}
