import { computed } from '@angular/core';
import { signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { start } from './history';
import { minutesOf } from './rules';
import { type Person, TASKS } from './tasks';

/** TODO: команды меняют состояние через patchState. */
export const PlanStore = signalStore(
  withState({ history: start(TASKS), refusal: '' }),
  withComputed(({ history }) => ({
    tasks: computed(() => history().present),
    minutes: computed(() => minutesOf(history().present)),
    canUndo: computed(() => false),
    canRedo: computed(() => false),
  })),
  withMethods(() => ({
    assign(id: string, person: Person | null): void {},
    undo(): void {},
    redo(): void {},
  })),
);
