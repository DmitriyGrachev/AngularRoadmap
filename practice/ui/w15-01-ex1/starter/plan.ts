import { Injectable, signal } from '@angular/core';
import { minutesOf } from './rules';
import { type Person, type PlanView, TASKS } from './tasks';

/** TODO: сейчас состояние может записать кто угодно, и правил никто не спрашивает. */
@Injectable()
export class Plan implements PlanView {
  readonly tasks = signal([...TASKS]);
  readonly minutes = signal(minutesOf(TASKS));
  readonly refusal = signal('');
  readonly canUndo = signal(false);
  readonly canRedo = signal(false);

  assign(id: string, person: Person | null): void {
    this.tasks.update(tasks => tasks.map(task => task.id === id ? { ...task, person } : task));
  }

  undo(): void {}

  redo(): void {}
}
