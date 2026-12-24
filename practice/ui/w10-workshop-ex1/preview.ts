// Готовый файл: запуск приложения. Запуск: npm.cmd run practice:ui -- w10-workshop, рядом — npm.cmd run practice:api
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

export { config } from './app.config';

@Component({
  selector: 'lesson-preview',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
export class Preview {}
