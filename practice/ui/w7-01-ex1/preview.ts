// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w7-01
import { Component, signal } from '@angular/core';
import { ISSUES, PEOPLE } from './data';
import { DataList } from './data-list';
import { ContentExample } from './example';
import { AppPanel } from './app-panel';

@Component({
  selector: 'lesson-preview',
  imports: [AppPanel, ContentExample, DataList],
  template: `
    <section class="preview"><p class="label">Разобранный пример</p><content-example /></section>
    <section class="preview">
      <p class="label">Ваши компоненты: одна панель и один список, три разных вида</p>
      <app-panel>
        <h2 panel-title>Заявки</h2>
        <button panel-actions type="button" (click)="issues.set([])">Очистить</button>
        <data-list [items]="issues()">
          <ng-template #row let-issue let-index="index">{{ index + 1 }}. {{ issue.title }} <b>{{ issue.open ? 'открыта' : 'закрыта' }}</b></ng-template>
          <ng-template #empty>Заявок нет. <button type="button" (click)="issues.set(all)">Вернуть</button></ng-template>
        </data-list>
      </app-panel>
      <app-panel>
        <h2 panel-title>Команда</h2>
        <data-list [items]="people">
          <ng-template #row let-person>{{ person.name }}: {{ person.tasks }}</ng-template>
        </data-list>
      </app-panel>
      <app-panel><p>Панель без заголовка и кнопок.</p></app-panel>
    </section>
  `,
})
export class Preview {
  readonly all = ISSUES;
  readonly issues = signal(ISSUES);
  readonly people = PEOPLE;
}
