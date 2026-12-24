import { computed, Injectable, signal } from '@angular/core';
import { change, redo, start, undo } from './history';
import { assign, minutesOf } from './rules';
import { type Person, type PlanView, TASKS } from './tasks';

/** План смены на обычных signals. Записать состояние может только этот класс. */
@Injectable()
export class Plan implements PlanView {
  private readonly state = signal({ history: start(TASKS), refusal: '' });

  readonly tasks = computed(() => this.state().history.present);
  readonly minutes = computed(() => minutesOf(this.tasks()));
  readonly refusal = computed(() => this.state().refusal);
  readonly canUndo = computed(() => this.state().history.past.length > 0);
  readonly canRedo = computed(() => this.state().history.future.length > 0);

  assign(id: string, person: Person | null): void {
    this.state.update(({ history }) => {
      const next = assign(history.present, id, person);
      return typeof next === 'string' ? { history, refusal: next } : { history: change(history, next), refusal: '' };
    });
  }

  undo(): void {
    this.state.update(({ history }) => ({ history: undo(history), refusal: '' }));
  }

  redo(): void {
    this.state.update(({ history }) => ({ history: redo(history), refusal: '' }));
  }
}
