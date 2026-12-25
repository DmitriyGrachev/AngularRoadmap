import { Component, inject, signal, viewChild } from '@angular/core';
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
    // TODO: this.api.save(draft), затем accept или refuse у редактора
  }
}
