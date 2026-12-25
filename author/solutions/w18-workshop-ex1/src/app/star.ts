import { Component, computed, type ElementRef, inject, input, output, viewChild } from '@angular/core';
import { Saved } from './saved';

/** Кнопка с двумя состояниями. Название не меняется: состояние сообщает aria-pressed. */
@Component({
  selector: 'app-star',
  template: `<button #button type="button" class="star" [attr.aria-label]="'Избранное: ' + id()" [attr.aria-pressed]="on()" (click)="press()">{{ on() ? '★' : '☆' }}</button>`,
})
export class Star {
  readonly id = input.required<string>();
  readonly pressed = output<void>();
  private readonly saved = inject(Saved);
  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
  protected readonly on = computed(() => this.saved.has(this.id()));

  focus(): void {
    this.button().nativeElement.focus();
  }

  protected press(): void {
    this.saved.toggle(this.id());
    this.pressed.emit();
  }
}
