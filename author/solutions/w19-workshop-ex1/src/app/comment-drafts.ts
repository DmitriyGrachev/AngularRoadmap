import { computed, inject, Injectable, linkedSignal } from '@angular/core';
import { CommentService } from './comment.service';
import { type Failure, failureOf } from './failure';
import { newKey } from './new-key';
import { Session } from './session';

/** Набранное, но ещё не ставшее комментарием. */
export interface CommentDraft {
  readonly text: string;
  /** Текст → ключ его запроса. Пишем ключ до отправки: страницу могут закрыть раньше, чем придёт ответ. */
  readonly keys: Readonly<Record<string, string>>;
  readonly sending: boolean;
  /** Чем закончилась последняя попытка. */
  readonly failure: Failure | null;
}

const EMPTY: CommentDraft = { text: '', keys: {}, sending: false, failure: null };

/** Черновики комментариев: у каждого человека по одному на заявку. Живут дольше страницы и переживают F5. */
@Injectable({ providedIn: 'root' })
export class CommentDrafts {
  private readonly service = inject(CommentService);
  private readonly session = inject(Session);
  private readonly owner = computed(() => this.session.user()?.login ?? '');
  /** Вошёл другой человек — начинаем с того, что оставил он. */
  private readonly drafts = linkedSignal<string, ReadonlyMap<string, CommentDraft>>({ source: this.owner, computation: () => new Map() });

  of(issue: string): CommentDraft {
    return this.drafts().get(issue) ?? stored(placeOf(this.owner(), issue));
  }

  /** Человек печатает. Прежний отказ был о другом тексте. */
  type(issue: string, text: string): void {
    this.put(this.owner(), issue, { ...this.of(issue), text, failure: null });
  }

  send(issue: string): void {
    const draft = this.of(issue), owner = this.owner(), text = draft.text.trim();
    if (draft.sending) return;
    const key = draft.keys[text] ?? newKey(), tried = { ...draft, keys: { ...draft.keys, [text]: key } };
    this.put(owner, issue, { ...tried, sending: true, failure: null });
    // Запись не отменяем при уходе со страницы: сервер мог уже начать её выполнять.
    this.service.add(issue, text, key).subscribe({
      next: () => this.put(owner, issue, EMPTY),
      error: (error: unknown) => this.put(owner, issue, { ...tried, failure: failureOf(error) }),
    });
  }

  /** Ответ мог прийти, когда вошёл уже другой человек. Тогда меняется только то, что лежит в браузере. */
  private put(owner: string, issue: string, draft: CommentDraft): void {
    const place = placeOf(owner, issue);
    if (draft.text.trim()) localStorage.setItem(place, JSON.stringify({ text: draft.text, keys: draft.keys }));
    else localStorage.removeItem(place);
    if (owner === this.owner()) this.drafts.update(drafts => new Map(drafts).set(issue, draft));
  }
}

const placeOf = (owner: string, issue: string): string => `comment-draft:${owner}:${issue}`;

function stored(place: string): CommentDraft {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(place) ?? 'null');
    return isStored(value) ? { ...EMPTY, ...value } : EMPTY;
  } catch {
    return EMPTY;
  }
}

function isStored(value: unknown): value is Pick<CommentDraft, 'text' | 'keys'> {
  return typeof value === 'object' && value !== null
    && 'text' in value && typeof value.text === 'string'
    && 'keys' in value && typeof value.keys === 'object' && value.keys !== null && Object.values(value.keys).every(key => typeof key === 'string');
}
