import { afterNextRender, Component, computed, effect, type ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { CommentForm } from './comment-form';
import { CommentItem } from './comment-item';
import { CommentService } from './comment.service';

/** Разговор о заявке. Загрузка своя: не пришли комментарии — заявка всё равно на месте, и написать можно. */
@Component({
  selector: 'app-issue-comments',
  imports: [CommentForm, CommentItem],
  templateUrl: './issue-comments.html',
})
export class IssueComments {
  readonly id = input.required<string>();
  private readonly service = inject(CommentService);
  private readonly head = viewChild.required<ElementRef<HTMLElement>>('head');
  private readonly listed = viewChild<ElementRef<HTMLElement>>('listed');

  protected readonly attempt = signal(0);
  protected readonly state = toSignal(
    toObservable(computed(() => ({ id: this.id(), attempt: this.attempt() }))).pipe(
      switchMap(({ id }) => this.service.list(id)),
    ),
    { initialValue: { kind: 'loading' as const } },
  );
  /** null — показать пока нечего. */
  protected readonly comments = computed(() => { const state = this.state(); return 'value' in state ? state.value : null; });

  constructor() {
    const injector = inject(Injector);
    // Комментарий исчезает вместе со своей кнопкой, и удалить его может коллега. Если на ней стоял фокус, он пропал бы.
    effect(() => {
      this.comments();
      const at = document.activeElement;
      if (at && this.listed()?.nativeElement.contains(at)) afterNextRender(() => { if (!at.isConnected) this.head().nativeElement.focus(); }, { injector });
    });
  }
}
