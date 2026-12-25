import { afterNextRender, Component, computed, effect, ElementRef, inject, Injector, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { type AbstractControl, ReactiveFormsModule } from '@angular/forms';
import { map } from 'rxjs';
import { DurationInput } from './duration-input';
import type { FieldErrors } from './field-errors';
import type { Step, StepDraft } from './models';
import { forgetRefusals, numberRows, type Refusal, refuseRows, remember, type SentRow } from './row-errors';
import { progressOf } from './steps';
import { addStep, createStepsForm, draftOf, fill, hasChanges, moveStep } from './steps-form';
import { textOf } from './texts';

/** Строки плана. О сервере не знает: отдаёт план и получает ответ. */
@Component({
  selector: 'app-steps-editor',
  imports: [DurationInput, ReactiveFormsModule],
  templateUrl: './steps-editor.html',
})
export class StepsEditor {
  /** Из чего собрать строки. Новое значение собирает их заново. */
  readonly steps = input.required<readonly Step[]>();
  /** План, который подтвердил сервер. От него считаем отличия. Строк он не трогает. */
  readonly confirmed = input.required<readonly Step[]>();
  /** Запрос ещё идёт. Править можно, сохранять второй раз — нет. */
  readonly saving = input(false);
  readonly saved = output<StepDraft[]>();
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly form = createStepsForm();
  /** Значения формы сигналом: иначе итог не узнает, что строки поменял код. */
  private readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), { initialValue: this.form.getRawValue() });
  protected readonly total = computed(() => progressOf(this.value().items));
  protected readonly moved = signal('');
  protected readonly changed = computed(() => { this.value(); return this.hasChanges(); });
  /** Что ушло в последнем запросе. */
  private sent: readonly SentRow[] = [];

  constructor() {
    effect(() => fill(this.form, this.steps()));
  }

  hasChanges(): boolean {
    return hasChanges(this.form, this.confirmed());
  }

  /** Сохранено: у новых строк появились номера. Сами строки не пересобираем: человек мог уйти вперёд, и у него открыто поле. */
  accept(saved: readonly Step[]): void {
    numberRows(this.sent, saved);
  }

  /** Отказ. Отмечает поля и возвращает остальное: о нём скажет страница. */
  refuse(errors: FieldErrors): Refusal {
    const refusal = refuseRows(this.form.controls.items.controls, this.sent, errors, ['title', 'minutes']);
    // Из-под рук фокус не забираем.
    if (!this.host.nativeElement.querySelector('input:focus')) this.focus('[aria-invalid="true"]');
    return refusal;
  }

  /** До первого ухода из поля молчим: человек ещё печатает. */
  protected problem({ touched, errors }: AbstractControl): string {
    return touched ? textOf(errors) : '';
  }

  protected add(): void {
    addStep(this.form);
    this.moved.set('');
    this.focus('.step-row:last-child .step-title');
  }

  protected remove(index: number): void {
    const { items } = this.form.controls;
    items.removeAt(index);
    this.moved.set('');
    // На место удалённой встала следующая. Не встала — берём последнюю.
    this.focus(items.length ? `.step-row:nth-child(${Math.min(index + 1, items.length)}) .step-title` : '.add-step');
  }

  protected move(index: number, by: 1 | -1): void {
    const { items } = this.form.controls, to = index + by, [pressed, other] = by < 0 ? ['.up', '.down'] : ['.down', '.up'];
    moveStep(this.form, index, to);
    this.moved.set(`${items.at(to).controls.title.value || 'Пустой шаг'}: место ${to + 1} из ${items.length}`);
    // У крайней строки нажатая кнопка выключается, и фокус на ней пропал бы.
    this.focus(`.step-row:nth-child(${to + 1}) ${to === 0 || to === items.length - 1 ? other : pressed}`);
  }

  protected submit(): void {
    if (this.saving()) return;
    // Пусть сервер решает заново: отказ мог устареть.
    forgetRefusals(this.form);
    this.form.markAllAsTouched();
    if (this.form.invalid) { this.focus('[aria-invalid="true"]'); return; }
    this.sent = remember(this.form.controls.items.controls);
    this.saved.emit(draftOf(this.form));
  }

  /** Строки ещё не перерисованы: нужного элемента пока нет, или он на старом месте. */
  private focus(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }
}
