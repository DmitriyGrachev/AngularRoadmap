// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w6-02
import { Component } from '@angular/core';
import { BookList } from './example';
import { IssueList } from './issue-list';

@Component({
  selector: 'lesson-preview',
  imports: [BookList, IssueList],
  template: `
    <section class="preview"><p class="label">Разобранный пример</p><book-list /></section>
    <section class="preview">
      <p class="label">Ваш список</p>
      <issue-list #list />
      <p class="preview-log">Опыты: <button type="button" (click)="reverse(list)">перевернуть список</button> <button type="button" (click)="list.issues.set([])">убрать все заявки</button></p>
    </section>
  `,
})
export class Preview {
  /** Новые объекты в обратном порядке: так выглядит свежий ответ сервера. */
  reverse(list: IssueList): void {
    list.issues.set(list.issues().map(issue => ({ ...issue })).reverse());
  }
}
