// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w11-02, рядом — npm.cmd run practice:api
import { JsonPipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { NewAccount } from './example';
import { IssueForm } from './issue-form';
import type { IssueDraft } from './models';

@Component({
  selector: 'lesson-preview',
  imports: [IssueForm, JsonPipe, NewAccount],
  template: `
    <section class="preview">
      <h2>Новая заявка</h2>
      <issue-form (saved)="saved.set($event)" />
      @if (saved(); as draft) { <pre class="preview-log">Форма пропустила: {{ draft | json }}</pre> }
      <p class="hint">Название «Фильтр забывает выбор» уже занято, регистр букв не важен.</p>
    </section>
    <section class="preview"><h2>Разобранный пример: ошибки как объекты</h2><new-account /></section>
  `,
})
export class Preview {
  protected readonly saved = signal<IssueDraft | null>(null);
}
