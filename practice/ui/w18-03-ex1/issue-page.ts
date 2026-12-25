// Готовый файл: страница, которая о входе почти ничего не знает.
import { HttpClient } from '@angular/common/http';
import { Component, type ElementRef, inject, signal, viewChild } from '@angular/core';
import { finalize } from 'rxjs';
import { background } from './background';
import { problemOf } from './problem';
import { Session } from './session';
import { SignInAgain } from './sign-in-again';
import { SignInDialog } from './sign-in-dialog';

interface Issue { readonly id: string; readonly title: string; readonly description: string; readonly version: number }

@Component({
  selector: 'issue-page',
  imports: [SignInDialog],
  template: `
    @if (again.needed() && !again.asking()) {
      <p class="ended" role="status">Вход закончился. <button type="button" class="enter-again" (click)="enterAgain()">Войти</button></p>
    }
    @if (issue(); as issue) {
      <h3>{{ issue.title }}</h3>
      <label for="description">Описание</label>
      <textarea #text id="description" rows="4" [value]="issue.description" (input)="state.set('')"></textarea>
      <button type="button" class="save" [attr.aria-disabled]="saving()" (click)="save(issue, text.value)">Сохранить</button>
      @if (session.isAdmin()) { <button type="button" class="remove" (click)="remove(issue)">Удалить</button> }
    }
    <p class="state" role="status">{{ state() }}</p>
    @if (failure()) { <p class="failed" role="alert">{{ failure() }}</p> }
    <p class="summary">Открытых заявок: {{ open() ?? '…' }}</p>
    <sign-in-dialog />
  `,
})
export class IssuePage {
  protected readonly session = inject(Session);
  protected readonly again = inject(SignInAgain);
  private readonly http = inject(HttpClient);
  protected readonly issue = signal<Issue | null>(null);
  protected readonly open = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly state = signal('');
  protected readonly failure = signal('');
  private readonly text = viewChild<ElementRef<HTMLElement>>('text');

  constructor() {
    this.http.get<Issue>('/api/issues/ISS-032').subscribe({ next: issue => this.issue.set(issue), error: (error: unknown) => this.failure.set(problemOf(error).text) });
    this.refresh();
  }

  /** Число в углу обновляется само. Мешать человеку ради него нельзя. */
  refresh(): void {
    this.http.get<{ OPEN: number }>('/api/summary', { context: background() }).subscribe({ next: ({ OPEN }) => this.open.set(OPEN), error: () => {} });
  }

  /** Кнопка исчезнет вместе со строкой, поэтому фокус переводим сами. */
  protected enterAgain(): void {
    this.again.ask().subscribe(entered => {
      if (!entered) return;
      this.failure.set('');
      this.text()?.nativeElement.focus();
    });
  }

  protected save({ id, version }: Issue, description: string): void {
    if (this.saving()) return;
    this.start('Сохраняем…');
    this.http.patch<Issue>(`/api/issues/${id}`, { description, version }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: issue => { this.issue.set(issue); this.state.set('Сохранено.'); },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected remove({ id }: Issue): void {
    if (this.saving()) return;
    this.start('Удаляем…');
    this.http.delete(`/api/issues/${id}`).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.issue.set(null); this.state.set('Удалена.'); },
      error: (error: unknown) => this.fail(error),
    });
  }

  private start(state: string): void {
    this.saving.set(true);
    this.failure.set('');
    this.state.set(state);
  }

  private fail(error: unknown): void {
    this.state.set('');
    this.failure.set(problemOf(error).text);
  }
}
