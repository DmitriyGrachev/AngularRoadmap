import { Component, computed, inject, input, output } from '@angular/core';
import { Saved } from './saved';

/** Кнопка с двумя состояниями. Название не меняется: состояние сообщает aria-pressed. */
@Component({
  selector: 'app-star',
  template: `<button type="button" class="star" [attr.aria-label]="'Избранное: ' + id()" [attr.aria-pressed]="on()" (click)="press()">{{ on() ? '★' : '☆' }}</button>`,
})
export class Star {
  readonly id = input.required<string>();
  readonly pressed = output<void>();
  private readonly saved = inject(Saved);
  protected readonly on = computed(() => this.saved.has(this.id()));

  protected press(): void {
    this.saved.toggle(this.id());
    this.pressed.emit();
  }
}
