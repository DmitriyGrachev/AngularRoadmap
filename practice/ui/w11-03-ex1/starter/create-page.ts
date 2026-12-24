import { Component } from '@angular/core';
import { IssueForm } from './issue-form';
import type { IssueDraft } from './models';

@Component({
  selector: 'create-page',
  imports: [IssueForm],
  template: `
    <h1>Новая заявка</h1>
    <issue-form (saved)="create($event)" />
  `, // TODO: ожидание, отказ, неизвестный итог
})
export class CreatePage {
  protected create(draft: IssueDraft): void {
    // TODO
  }
}
