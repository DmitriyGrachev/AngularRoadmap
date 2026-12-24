import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { change, redo, start, undo } from './history';
import { assign, minutesOf } from './rules';
import { type Person, TASKS } from './tasks';

/** Тот же план на библиотеке. Правила те же, меняется только способ их собрать. */
export const PlanStore = signalStore(
  withState({ history: start(TASKS), refusal: '' }),
  withComputed(({ history }) => ({
    tasks: computed(() => history().present),
    minutes: computed(() => minutesOf(history().present)),
    canUndo: computed(() => history().past.length > 0),
    canRedo: computed(() => history().future.length > 0),
  })),
  withMethods(store => ({
    assign(id: string, person: Person | null): void {
      patchState(store, ({ history }) => {
        const next = assign(history.present, id, person);
        return typeof next === 'string' ? { refusal: next } : { history: change(history, next), refusal: '' };
      });
    },
    undo(): void {
      patchState(store, ({ history }) => ({ history: undo(history), refusal: '' }));
    },
    redo(): void {
      patchState(store, ({ history }) => ({ history: redo(history), refusal: '' }));
    },
  })),
);
