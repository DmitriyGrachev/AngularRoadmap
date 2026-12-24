// Готовый файл: чужая функция на той же странице. Сравнение тоже живёт в адресе: ?compare=phone-1a&compare=phone-2a
import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'compare-button',
  template: `<button type="button" class="compare" [attr.aria-pressed]="chosen()" (click)="toggle()">{{ chosen() ? 'В сравнении' : 'Сравнить' }}</button>`,
})
export class CompareButton {
  readonly id = input.required<string>();
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });
  private readonly all = computed(() => this.params().getAll('compare'));
  protected readonly chosen = computed(() => this.all().includes(this.id()));

  protected toggle(): void {
    const compare = this.chosen() ? this.all().filter(id => id !== this.id()) : [...this.all(), this.id()];
    this.router.navigate([], { queryParams: { compare: compare.length ? compare : null }, queryParamsHandling: 'merge' });
  }
}
