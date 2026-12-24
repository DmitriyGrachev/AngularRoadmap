import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { type Issue, type IssueStatus, STATUS_LABELS, STATUSES } from './issues';

/** Содержимое окна «Сменить статус». Ничего не меняет сам, только возвращает ответ. */
@Component({
  selector: 'status-dialog',
  imports: [ReactiveFormsModule],
  template: `
    <div class="modal-header">
      <h2 class="modal-title fs-5" id="status-title">{{ issue()?.id }}: новый статус</h2>
      <button type="button" class="btn-close" aria-label="Закрыть" (click)="modal.dismiss()"></button>
    </div>
    <div class="modal-body">
      <label class="form-label" for="new-status">Статус</label>
      <select class="form-select" id="new-status" ngbAutofocus [formControl]="status">
        @for (item of statuses; track item) { <option [value]="item">{{ labels[item] }}</option> }
      </select>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-outline-secondary" (click)="modal.dismiss()">Отмена</button>
      <button type="button" class="btn btn-primary" (click)="modal.close(status.value)">Сохранить</button>
    </div>
  `,
})
export class StatusDialog {
  protected readonly statuses = STATUSES;
  protected readonly labels = STATUS_LABELS;
  protected readonly modal = inject(NgbActiveModal);
  protected readonly issue = signal<Issue | null>(null);
  protected readonly status = new FormControl<IssueStatus>('OPEN', { nonNullable: true });

  /** Страница вызывает его сразу после открытия окна. */
  show(issue: Issue): void {
    this.issue.set(issue);
    this.status.setValue(issue.status);
  }
}
