import { Component, inject, signal, viewChild } from '@angular/core';
import { failureOf } from './failure';
import { fieldErrorsOf } from './field-errors';
import type { Purchase, PurchaseDraft } from './purchase';
import { PurchaseApi } from './purchase-api';
import { PurchaseEditor } from './purchase-editor';

@Component({
  selector: 'purchase-page',
  imports: [PurchaseEditor],
  template: `
    @if (purchase(); as purchase) {
      <purchase-editor [purchase]="purchase" [saving]="saving()" (saved)="save($event)" />
    } @else if (!problem()) {
      <p class="loading" role="status">Загружаем закупку…</p>
    }
    @if (problem(); as text) { <p class="failed" role="alert">{{ text }}</p> }
    @if (problem() && !purchase()) { <button type="button" class="again" (click)="load()">Повторить</button> }
  `,
})
export class PurchasePage {
  private readonly api = inject(PurchaseApi);
  private readonly editor = viewChild.required(PurchaseEditor);
  protected readonly purchase = signal<Purchase | null>(null);
  protected readonly saving = signal(false);
  protected readonly problem = signal('');

  constructor() {
    this.load();
  }

  protected load(): void {
    this.problem.set('');
    this.api.load().subscribe({ next: purchase => this.purchase.set(purchase), error: () => this.problem.set('Закупка не загрузилась.') });
  }

  protected save(draft: PurchaseDraft): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.problem.set('');
    this.api.save(draft).subscribe({
      // purchase не меняем: новое значение на входе заново собрало бы строки и стёрло то, что набрали за это время.
      next: saved => { this.saving.set(false); this.editor().accept(saved); },
      error: (error: unknown) => { this.saving.set(false); this.problem.set(this.explain(error)); },
    });
  }

  private explain(error: unknown): string {
    const errors = fieldErrorsOf(error);
    if (Object.keys(errors).length === 0) {
      const failure = failureOf(error);
      return failure.kind === 'refused' ? failure.text : 'Не удалось узнать, сохранена ли закупка. Нажмите «Сохранить» ещё раз: повтор безопасен.';
    }
    const { placed, homeless } = this.editor().refuse(errors);
    if (!placed && !homeless.length) return 'Пока сервер отвечал, строки изменились. Сохраните ещё раз.';
    return [...homeless, ...(placed ? ['Проверьте отмеченные поля.'] : [])].join(' ');
  }
}
