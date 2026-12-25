import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import type { Step, StepDraft } from './models';
import { trimmedLength } from './rules';
import { samePlan } from './steps';

export type StepForm = FormGroup<{
  id: FormControl<string | null>;
  title: FormControl<string>;
  minutes: FormControl<number | null>;
  done: FormControl<boolean>;
}>;
export type StepsForm = FormGroup<{ items: FormArray<StepForm> }>;

export const NEW_STEP: StepDraft = { id: null, title: '', minutes: null, done: false };

function createStep({ id, title, minutes, done }: StepDraft): StepForm {
  return new FormGroup({
    id: new FormControl(id),
    title: new FormControl(title, { nonNullable: true, validators: trimmedLength(1, 200) }),
    // Длиннее дня шаг не бывает, но сколько длится день, знает только сервер.
    minutes: new FormControl(minutes, Validators.min(1)),
    done: new FormControl(done, { nonNullable: true }),
  });
}

/** Пустая форма. Шаги в неё кладёт fill. */
export function createStepsForm(): StepsForm {
  return new FormGroup({ items: new FormArray<StepForm>([]) });
}

export function fill({ controls: { items } }: StepsForm, steps: readonly Step[]): void {
  items.clear();
  items.push(steps.map(createStep));
}

export function addStep({ controls: { items } }: StepsForm): void {
  items.push(createStep(NEW_STEP));
}

/** Переставляет саму строку, а не её значения: вместе с ней едут touched, ошибки и поле на экране. */
export function moveStep({ controls: { items } }: StepsForm, from: number, to: number): void {
  const row = items.at(from);
  items.removeAt(from, { emitEvent: false });
  items.insert(to, row);
}

/** То, что уйдёт на сервер. */
export function draftOf(form: StepsForm): StepDraft[] {
  return form.getRawValue().items.map(step => ({ ...step, title: step.title.trim() }));
}

/** Отличается ли набранное. «полтора часа» — тоже правка, хотя значение у неё null, как у пустого поля. */
export function hasChanges(form: StepsForm, steps: readonly Step[]): boolean {
  return !samePlan(draftOf(form), steps) || form.controls.items.controls.some(({ controls: { minutes } }) => minutes.hasError('duration'));
}
