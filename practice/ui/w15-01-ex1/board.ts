// Готовый файл: доска. Ей всё равно, кто хранит план: собственный класс или signalStore.
import { Component, input } from '@angular/core';
import { LIMIT, PEOPLE, type PlanView } from './tasks';

@Component({
  selector: 'plan-board',
  template: `
    @let plan = store();
    <p><button type="button" class="undo" [disabled]="!plan.canUndo()" (click)="plan.undo()">Отменить</button> <button type="button" class="redo" [disabled]="!plan.canRedo()" (click)="plan.redo()">Вернуть</button></p>
    <p class="refusal" role="status">{{ plan.refusal() }}</p>
    <ul class="people">@for (person of people; track person) { <li>{{ person }}: {{ plan.minutes()[person] }} из {{ limit }} мин</li> }</ul>
    <ul class="tasks">
      @for (task of plan.tasks(); track task.id) {
        <li>
          <span>{{ task.title }}, {{ task.minutes }} мин</span>
          <select #choice [attr.aria-label]="'Исполнитель: ' + task.title" (change)="choose(task.id, choice)">
            <option value="" [selected]="!task.person">Никто</option>
            @for (person of people; track person) { <option [value]="person" [selected]="task.person === person">{{ person }}</option> }
          </select>
        </li>
      }
    </ul>
  `,
  styles: '.people, .tasks { padding: 0; list-style: none; } .people { display: flex; flex-wrap: wrap; gap: 6px 20px; } .tasks li { display: flex; gap: 12px; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e3e9eb; } .refusal { min-height: 1.5em; margin: 0; color: #9f2d20; }',
})
export class PlanBoard {
  readonly store = input.required<PlanView>();
  protected readonly people = PEOPLE;
  protected readonly limit = LIMIT;

  protected choose(id: string, choice: HTMLSelectElement): void {
    this.store().assign(id, PEOPLE.find(person => person === choice.value) ?? null);
    // Отказ не меняет данных, и Angular не тронет select. Выбор возвращаем на место сами.
    choice.value = this.store().tasks().find(task => task.id === id)?.person ?? '';
  }
}
