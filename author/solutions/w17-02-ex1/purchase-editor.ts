import { DecimalPipe } from '@angular/common';
import { afterNextRender, Component, computed, effect, ElementRef, inject, Injector, input, linkedSignal, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { map } from 'rxjs';
import type { FieldErrors } from './field-errors';
import { LIMIT, type Purchase, type PurchaseDraft } from './purchase';
import { addItem, createPurchaseForm, draftOf, fill, hasChanges, type ItemForm, moveItem, nameKey, sumOf, totalOf } from './purchase-form';
import { forgetRefusals, numberRows, type Refusal, refuseField, refuseRows, remember, type SentRow } from './row-errors';

@Component({
  selector: 'purchase-editor',
  imports: [DecimalPipe, ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      @let title = form.controls.title;
      <label for="title">Для чего закупка</label>
      <input id="title" formControlName="title" [attr.aria-invalid]="title.touched && title.invalid" aria-describedby="title-error" />
      <p class="error" id="title-error">{{ title.errors?.['server'] ?? (title.touched && title.invalid ? 'Напишите, для чего закупка.' : '') }}</p>

      <ol class="items">
        @for (row of form.controls.items.controls; track row) {
          @let problem = problemOf(row);
          <li class="item">
            <fieldset [formGroup]="row">
              <legend>Строка {{ $index + 1 }}</legend>
              <label class="wide">Название <input class="name" formControlName="name" [attr.aria-invalid]="problem.field === 'name'" [attr.aria-describedby]="'error-' + $index" /></label>
              <label>Количество <input class="quantity" type="number" formControlName="quantity" [attr.aria-invalid]="problem.field === 'quantity'" [attr.aria-describedby]="'error-' + $index" /></label>
              <label>Цена, ₽ <input class="price" type="number" formControlName="price" [attr.aria-invalid]="problem.field === 'price'" [attr.aria-describedby]="'error-' + $index" /></label>
              <p class="sum">{{ sumOf(value().items[$index]) | number }} ₽</p>
              <div class="tools">
                <button type="button" class="up" [attr.aria-label]="'Поднять строку ' + ($index + 1)" [disabled]="$first" (click)="move($index, -1)">↑</button>
                <button type="button" class="down" [attr.aria-label]="'Опустить строку ' + ($index + 1)" [disabled]="$last" (click)="move($index, 1)">↓</button>
                <button type="button" class="remove" [attr.aria-label]="'Удалить строку ' + ($index + 1)" (click)="remove($index)">×</button>
              </div>
              <p class="error" [id]="'error-' + $index">{{ problem.text }}</p>
            </fieldset>
          </li>
        }
      </ol>
      @let errors = form.controls.items.errors;
      @if (errors?.['empty']) { <p class="list-error" role="alert" tabindex="-1">Добавьте хотя бы одну строку.</p> }
      @if (errors?.['limit']) { <p class="list-error" role="alert" tabindex="-1">Сумма больше {{ limit | number }} ₽: такую закупку сначала согласуют.</p> }
      <p class="moved" role="status">{{ moved() }}</p>

      <button type="button" class="add" (click)="add()">Добавить строку</button>
      <p class="total">Итого: {{ total() | number }} ₽</p>
      <div class="actions">
        <button type="submit" class="save" [attr.aria-disabled]="saving()">Сохранить</button>
        <button type="button" class="undo" (click)="undo()">Отменить правки</button>
        <p class="state" role="status">{{ saving() ? 'Сохраняем…' : changed() ? 'Есть несохранённые правки.' : 'Всё сохранено.' }}</p>
      </div>
    </form>
  `,
})
export class PurchaseEditor {
  readonly purchase = input.required<Purchase>();
  /** Запрос ещё идёт. Править можно, сохранять второй раз — нет. */
  readonly saving = input(false);
  readonly saved = output<PurchaseDraft>();
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly limit = LIMIT;
  protected readonly sumOf = sumOf;
  protected readonly form = createPurchaseForm();
  /** Значения формы сигналом: иначе суммы не узнают, что строки поменял код. */
  protected readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), { initialValue: this.form.getRawValue() });
  protected readonly total = computed(() => totalOf(this.value().items));
  protected readonly moved = signal('');
  /** С чем сравниваем набранное: закупка со входа, а после сохранения — ответ сервера. */
  private readonly base = linkedSignal(() => this.purchase());
  protected readonly changed = computed(() => { this.value(); return this.hasChanges(); });
  /** Что ушло в последнем запросе. */
  private sent: { readonly title: string; readonly rows: readonly SentRow[] } = { title: '', rows: [] };

  constructor() {
    effect(() => fill(this.form, this.purchase()));
  }

  hasChanges(): boolean {
    return hasChanges(this.form, this.base());
  }

  /** Сохранено. Строки не пересобираем: человек мог уйти вперёд, и у него открыто поле. */
  accept(saved: Purchase): void {
    numberRows(this.sent.rows, saved.items);
    this.base.set(saved);
  }

  /** Отказ. Отмечает поля и возвращает остальное: о нём скажет страница. */
  refuse({ title = [], ...errors }: FieldErrors): Refusal {
    const { controls } = this.form, atTitle = title.length > 0 && refuseField(controls.title, this.sent.title, title);
    const { placed, homeless } = refuseRows(controls.items.controls, this.sent.rows, errors, ['name', 'quantity', 'price']);
    if (!this.typing()) this.focus('[aria-invalid="true"]');
    return { placed: placed + Number(atTitle), homeless };
  }

  /** Первая ошибка строки. Повтор названия знает только список, а показать его нужно у поля. */
  protected problemOf({ controls: { name, quantity, price } }: ItemForm): { field: string; text: string } {
    for (const [field, { errors }] of Object.entries({ name, quantity, price })) if (errors?.['server']) return { field, text: errors['server'] };
    if (name.touched && name.invalid) return { field: 'name', text: 'Напишите, что купить.' };
    if (this.isRepeated(nameKey(name.value))) return { field: 'name', text: 'Такая строка уже есть.' };
    if (quantity.touched && quantity.invalid) return { field: 'quantity', text: 'Количество — целое число от 1 до 999.' };
    if (price.touched && price.invalid) return { field: 'price', text: 'Цена — целое число рублей.' };
    return { field: '', text: '' };
  }

  /** Отмечаем все одинаковые строки, как только человек вышел из любой из них. */
  private isRepeated(key: string): boolean {
    const { items } = this.form.controls, repeated: string[] = items.errors?.['repeated'] ?? [];
    return repeated.includes(key) && items.controls.some(({ controls: { name } }) => name.touched && nameKey(name.value) === key);
  }

  protected add(): void {
    addItem(this.form);
    this.moved.set('');
    this.focus('.item:last-child .name');
  }

  protected remove(index: number): void {
    const { items } = this.form.controls;
    items.removeAt(index);
    this.moved.set('');
    // На место удалённой встала следующая. Не встала — берём последнюю.
    this.focus(items.length ? `.item:nth-child(${Math.min(index + 1, items.length)}) .name` : '.add');
  }

  protected move(index: number, step: 1 | -1): void {
    const { items } = this.form.controls, to = index + step, [pressed, other] = step < 0 ? ['.up', '.down'] : ['.down', '.up'];
    moveItem(this.form, index, to);
    this.moved.set(`${items.at(to).controls.name.value || 'Пустая строка'}: место ${to + 1} из ${items.length}`);
    // У крайней строки нажатая кнопка выключается, и фокус на ней пропал бы.
    this.focus(`.item:nth-child(${to + 1}) ${to === 0 || to === items.length - 1 ? other : pressed}`);
  }

  protected undo(): void {
    fill(this.form, this.base());
    this.moved.set('');
  }

  protected submit(): void {
    if (this.saving()) return;
    // Отказ мог зависеть от соседнего поля, а его уже исправили. Пусть сервер решает заново.
    forgetRefusals(this.form);
    this.form.markAllAsTouched();
    if (this.form.invalid) { this.focus('[aria-invalid="true"], .list-error'); return; }
    this.sent = { title: this.form.controls.title.value, rows: remember(this.form.controls.items.controls) };
    this.saved.emit(draftOf(this.form));
  }

  /** Печатает ли человек прямо сейчас: из-под рук фокус не забираем. */
  private typing(): boolean {
    return this.host.nativeElement.querySelector('input:focus') !== null;
  }

  /** Строки ещё не перерисованы: нужного элемента пока нет, или он на старом месте. */
  private focus(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }
}
