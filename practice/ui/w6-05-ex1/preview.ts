// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w6-05
import { Component, computed, signal } from '@angular/core';
import { ReviewForm } from './example';
import { IssueTable } from './issue-table';
import { ISSUES, type ListState } from './issues';
import { SearchBox } from './search-box';

@Component({
  selector: 'lesson-preview',
  imports: [IssueTable, ReviewForm, SearchBox],
  template: `
    <section class="preview"><p class="label">Разобранный пример</p><review-form /></section>
    <section class="preview">
      <p class="label">Ваши компоненты</p>
      <p>
        @for (kind of kinds; track kind) {
          <button type="button" (click)="selected.set(kind)">{{ kind }}</button>
        }
      </p>
      <search-box [(text)]="query" (submitted)="log.set('Искать: ' + $event)" />
      <issue-table [state]="state()" [query]="query()" (retry)="selected.set('ready')" />
      <p class="preview-log">query = «{{ query() }}» {{ log() }}</p>
    </section>
  `,
})
export class Preview {
  readonly kinds = ['loading', 'failed', 'ready'] as const;
  readonly selected = signal<ListState['kind']>('ready');
  readonly query = signal('');
  readonly log = signal('');
  readonly state = computed<ListState>(() => {
    const kind = this.selected(), query = this.query().trim().toLowerCase();
    if (kind === 'loading') return { kind };
    if (kind === 'failed') return { kind, message: 'Нет связи с сервером' };
    return { kind, issues: ISSUES.filter(issue => issue.title.toLowerCase().includes(query)) };
  });
}
