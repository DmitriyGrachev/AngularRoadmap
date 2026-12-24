// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w14-02
import { provideHttpClient } from '@angular/common/http';
import { type ApplicationConfig, Component } from '@angular/core';
import { IssuePane } from './lists';
import { Playground } from './playground';

export const config: ApplicationConfig = { providers: [provideHttpClient()] };

@Component({
  selector: 'lesson-preview',
  imports: [IssuePane, Playground],
  template: `
    <section class="preview"><h2>Ответу верят на слово</h2><issue-pane [checked]="false" /></section>
    <section class="preview"><h2>Ответ проверен</h2><issue-pane [checked]="true" /></section>
    <section class="preview"><h2>Одна заявка и ваша схема</h2><schema-playground /></section>
  `,
})
export class Preview {}
