import { Component, computed, type ElementRef, inject, input, linkedSignal, viewChild } from '@angular/core';
import { CommentDrafts } from './comment-drafts';
import { LONGEST } from './comment.schema';

/** С какого остатка показывать счётчик: раньше он только отвлекает. */
const NEAR = 100;

/** Поле нового комментария. Черновик, отправка и её итог живут в CommentDrafts, здесь — только разговор с человеком. */
@Component({
  selector: 'app-comment-form',
  templateUrl: './comment-form.html',
})
export class CommentForm {
  readonly issue = input.required<string>();
  protected readonly drafts = inject(CommentDrafts);
  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>('field');

  protected readonly draft = computed(() => this.drafts.of(this.issue()));
  private readonly left = computed(() => LONGEST - this.draft().text.trim().length);
  protected readonly counter = computed(() => {
    const left = this.left();
    return left < 0 ? `Лишних знаков: ${-left}` : left <= NEAR ? `Осталось знаков: ${left}` : '';
  });
  /** Что не так с текстом. Молчим, пока не нажали «Отправить», и снова, когда текст поправили. */
  protected readonly wrong = linkedSignal({ source: () => `${this.issue()} ${this.draft().text}`, computation: () => '' });

  protected send(): void {
    const left = this.left();
    this.wrong.set(left === LONGEST ? 'Напишите что-нибудь.' : left < 0 ? `Не больше ${LONGEST} символов.` : '');
    if (this.wrong()) this.field().nativeElement.focus(); else this.drafts.send(this.issue());
  }
}
