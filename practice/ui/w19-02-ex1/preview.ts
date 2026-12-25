// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w19-02
import { Component, signal } from '@angular/core';
import { journal } from './journal';
import { JournalPage } from './journal-page';

@Component({
  selector: 'lesson-preview',
  imports: [JournalPage],
  template: `
    <p><button type="button" class="toggle-page" (click)="open.set(!open())">{{ open() ? 'Закрыть журнал' : 'Открыть журнал' }}</button></p>
    @if (open()) { <section class="preview"><journal-page [entries]="entries" /></section> }
  `,
})
export class Preview {
  protected readonly entries = journal;
  protected readonly open = signal(true);
}
