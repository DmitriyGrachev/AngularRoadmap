import { Component, computed, Directive, effect, ElementRef, inject, input, numberAttribute, signal, TemplateRef, ViewContainerRef } from '@angular/core';

/** Считает знаки в поле и отмечает лишние. Поле остаётся обычным textarea. */
@Directive({
  selector: 'textarea[limitHint]',
  exportAs: 'limitHint',
  host: {
    '(input)': 'length.set(field.value.length)',
    '[class.over]': 'left() < 0',
    '[attr.aria-invalid]': 'left() < 0',
  },
})
export class LimitHint {
  readonly limitHint = input.required({ transform: numberAttribute });
  readonly left = computed(() => this.limitHint() - this.length());

  protected readonly field = inject<ElementRef<HTMLTextAreaElement>>(ElementRef).nativeElement;
  protected readonly length = signal(0);
}

/** Повторяет образец заданное число раз. */
@Directive({ selector: '[repeat]' })
export class Repeat {
  readonly repeat = input.required<number>();

  constructor() {
    const template = inject<TemplateRef<{ $implicit: number }>>(TemplateRef);
    const place = inject(ViewContainerRef);
    effect(() => {
      place.clear();
      for (let number = 1; number <= this.repeat(); number++) place.createEmbeddedView(template, { $implicit: number });
    });
  }

  /** Подсказка компилятору: let-переменная в шаблоне — число. */
  static ngTemplateContextGuard(directive: Repeat, context: unknown): context is { $implicit: number } {
    return true;
  }
}

@Component({
  selector: 'directives-example',
  imports: [LimitHint, Repeat],
  template: `
    <textarea limitHint="20" #hint="limitHint" aria-label="Комментарий"></textarea>
    <p>Осталось знаков: {{ hint.left() }}</p>
    <p><b *repeat="3; let n">{{ n.toFixed(1) }} </b></p>
  `,
  styles: `.over { outline: 2px solid #b3261e; }`,
})
export class DirectivesExample {}
