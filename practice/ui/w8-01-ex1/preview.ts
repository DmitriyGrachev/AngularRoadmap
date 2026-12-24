// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w8-01
import { Component, signal } from '@angular/core';
import { PlayersExample } from './example';
import { IssueDetails } from './issue-details';
import { IssueList } from './issue-list';
import { OpenCounter } from './open-counter';

@Component({
  selector: 'lesson-preview',
  imports: [IssueDetails, IssueList, OpenCounter, PlayersExample],
  template: `
    <section class="preview"><p class="label">Разобранный пример</p><players-example /></section>
    <section class="preview">
      <p class="label">Ваши компоненты</p>
      <open-counter />
      <div class="columns"><issue-list /> <issue-details /></div>
      <p><button type="button" (click)="second.set(!second())">{{ second() ? 'Убрать второй список' : 'Показать второй список' }}</button></p>
      @if (second()) {
        <issue-list />
      }
    </section>
  `,
  styles: `.columns { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }`,
})
export class Preview {
  readonly second = signal(false);
}
