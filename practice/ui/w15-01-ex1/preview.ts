// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w15-01
import { Component, inject } from '@angular/core';
import { PlanBoard } from './board';
import { Plan } from './plan';
import { PlanStore } from './plan.store';

@Component({
  selector: 'lesson-preview',
  imports: [PlanBoard],
  providers: [Plan, PlanStore],
  template: `
    <div class="two">
      <section class="preview"><h2>Свой класс</h2><plan-board [store]="own" /></section>
      <section class="preview"><h2>signalStore</h2><plan-board [store]="library" /></section>
    </div>
  `,
  styles: '.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 24px; }',
})
export class Preview {
  protected readonly own = inject(Plan);
  protected readonly library = inject(PlanStore);
}
