// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w11-01
import { JsonPipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { MailSettings } from './example';
import { IssueForm } from './issue-form';
import type { IssueDraft } from './models';

@Component({
  selector: 'lesson-preview',
  imports: [IssueForm, JsonPipe, MailSettings],
  template: `
    <section class="preview">
      <h2>Новая заявка</h2>
      <issue-form #form (saved)="add($event)" />
      <p><button type="button" (click)="form.fill({ title: 'Не открывается письмо', description: 'Ошибка в шапке.' })">Заполнить из кода</button></p>
    </section>
    <section class="preview">
      <h2>Что ушло бы на сервер</h2>
      @for (draft of drafts(); track $index) { <pre class="preview-log">{{ draft | json }}</pre> } @empty { <p>Пока ничего</p> }
    </section>
    <section class="preview"><h2>Разобранный пример: настройки писем</h2><mail-settings /></section>
  `,
})
export class Preview {
  protected readonly drafts = signal<readonly IssueDraft[]>([]);
  protected add(draft: IssueDraft): void { this.drafts.update(drafts => [draft, ...drafts]); }
}
