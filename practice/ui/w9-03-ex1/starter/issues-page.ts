import { Component, inject, signal } from '@angular/core';
import { IssueApi } from './issue-api';
import type { Issue, Page } from './models';

@Component({
  selector: 'issues-page',
  template: `
    <h2>Очередь</h2>
    <button type="button" class="refresh" (click)="load()">Обновить</button>

    @if (loading()) { <p class="loading" role="status">Загружаем заявки…</p> }
    @if (failure()) { <p class="failed" role="alert">{{ failure() }}</p> }
    @if (!page()?.items?.length) { <p class="empty">Заявок нет</p> }
    <ul>
      @for (issue of page()?.items; track issue.id) { <li class="issue">{{ issue.title }}</li> }
    </ul>
  `,
})
export class IssuesPage {
  // TODO: замените три независимых значения одним LoadState<Page<Issue>>
  protected readonly loading = signal(false);
  protected readonly failure = signal('');
  protected readonly page = signal<Page<Issue> | undefined>(undefined);
  private readonly api = inject(IssueApi);

  constructor() { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.api.list({ page: 0 }).subscribe(page => {
      this.page.set(page);
      this.loading.set(false);
    });
  }
}
