import { Component, inject, signal, type TemplateRef } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';

@Component({
  selector: 'grid-probe',
  template: `
    <p class="mb-2">
      Ширина окна сейчас:
      <b class="d-md-none">до 768</b>
      <b class="d-none d-md-inline d-xl-none">от 768 до 1200</b>
      <b class="d-none d-xl-inline">от 1200</b>
    </p>

    <div class="row g-3 mb-3">
      @for (name of ['Первый', 'Второй', 'Третий']; track name) {
        <div class="col-12 col-md-6 col-xl-4"><div class="p-3 border rounded bg-light">{{ name }}</div></div>
      }
    </div>

    <button type="button" class="btn btn-outline-primary" (click)="ask(question)">Спросить</button>
    <p class="answer mt-2 mb-0" role="status">{{ answer() }}</p>

    <ng-template #question let-modal>
      <div class="modal-body">
        <p id="question-title">Перезапустить сервис печати?</p>
        <button type="button" class="btn btn-primary me-2" (click)="modal.close('перезапустить')">Да</button>
        <button type="button" class="btn btn-outline-secondary" (click)="modal.dismiss('кнопка «Нет»')">Нет</button>
      </div>
    </ng-template>
  `,
})
export class GridProbe {
  private readonly modal = inject(NgbModal);
  protected readonly answer = signal('Ответа ещё нет.');

  protected ask(question: TemplateRef<unknown>): void {
    this.modal.open(question, { ariaLabelledBy: 'question-title' }).result.then(
      value => this.answer.set(`close: ${value}`),
      reason => this.answer.set(`dismiss: ${reason}`),
    );
  }
}
