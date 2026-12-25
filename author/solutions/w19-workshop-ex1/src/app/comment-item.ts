import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { finalize } from 'rxjs';
import type { IssueComment } from './comment.schema';
import { CommentService } from './comment.service';
import { type Failure, failureOf } from './failure';
import { Questions } from './questions';
import { Session } from './session';

/** Один комментарий и всё о его удалении. */
@Component({
  selector: 'app-comment-item',
  imports: [DatePipe],
  templateUrl: './comment-item.html',
})
export class CommentItem {
  readonly issue = input.required<string>();
  readonly comment = input.required<IssueComment>();
  private readonly service = inject(CommentService);
  private readonly session = inject(Session);
  private readonly questions = inject(Questions);

  /** Кнопка — только подсказка. Решает сервер. */
  protected readonly removable = computed(() => this.session.isAdmin() || this.session.user()?.login === this.comment().author.login);
  protected readonly removing = signal(false);
  protected readonly failure = signal<Failure | null>(null);

  protected remove(): void {
    const { id, text } = this.comment();
    if (this.removing() || !this.questions.removeComment(text)) return;
    this.removing.set(true);
    this.failure.set(null);
    this.service.remove(this.issue(), id).pipe(finalize(() => this.removing.set(false))).subscribe({
      error: (error: unknown) => this.failure.set(failureOf(error)),
    });
  }
}
