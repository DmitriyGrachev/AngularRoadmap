// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w6-01
import { Component } from '@angular/core';
import { App } from './app';
import { LessonExample } from './example';

@Component({
  selector: 'lesson-preview',
  imports: [App, LessonExample],
  template: `
    <section class="preview"><p class="label">Разобранный пример</p><lesson-example /></section>
    <section class="preview"><p class="label">Ваше приложение</p><app-root /></section>
  `,
})
export class Preview {}
