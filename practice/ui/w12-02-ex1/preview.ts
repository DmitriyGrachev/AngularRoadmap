// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w12-02
import { type ApplicationConfig, Component, signal } from '@angular/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import { MaterialProbe } from './example';
import { provideIcons } from './icons';
import { IssueForm } from './issue-form';
import type { IssueDraft } from './models';

export const config: ApplicationConfig = {
  providers: [
    provideIcons(),
    // Один вид полей на всё приложение, чтобы не писать appearance у каждого.
    { provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { appearance: 'outline' } },
  ],
};

@Component({
  selector: 'lesson-preview',
  imports: [IssueForm, MaterialProbe],
  template: `
    <section class="preview">
      <h1>Новая заявка</h1>
      <issue-form (saved)="saved.set(json($event))" />
      <pre class="preview-log">{{ saved() }}</pre>
    </section>
    <section class="preview"><h2>Разобранный пример: кнопки, поля, тема</h2><material-probe /></section>
  `,
})
export class Preview {
  protected readonly saved = signal('Событие saved ещё не приходило.');
  protected readonly json = (draft: IssueDraft) => JSON.stringify(draft);
}
