// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w17-03
import { Component } from '@angular/core';
import { AmountDemo } from './example';
import { TimeNote } from './time-note';

@Component({
  selector: 'lesson-preview',
  imports: [AmountDemo, TimeNote],
  template: `
    <section class="preview"><h2>Время и срочность</h2><time-note /></section>
    <section class="preview"><h2>Разобранный пример: три ошибки в чужом поле</h2><amount-demo /></section>
  `,
})
export class Preview {}
