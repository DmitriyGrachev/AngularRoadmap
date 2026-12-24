// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w9-02, рядом — npm.cmd run practice:api
import { Component, signal } from '@angular/core';
import { DutyPanel } from './duty-panel';
import { NetworkExample } from './example';

@Component({
  selector: 'lesson-preview',
  imports: [DutyPanel, NetworkExample],
  template: `
    <section class="preview">
      <h2>Разобранный пример</h2>
      <button type="button" class="ghost" (click)="example.set(!example())">{{ example() ? 'Убрать' : 'Показать' }}</button>
      @if (example()) { <network-example /> }
    </section>
    <section class="preview">
      <h2>Ваша панель</h2>
      <button type="button" class="ghost" (click)="panel.set(!panel())">{{ panel() ? 'Убрать панель' : 'Показать панель' }}</button>
      @if (panel()) { <duty-panel /> }
    </section>
  `,
})
export class Preview {
  protected readonly example = signal(true);
  protected readonly panel = signal(true);
}
