import { inject, Injectable } from '@angular/core';
import { type IssueDraft, PRIORITIES } from './models';
import { Session } from './session';

/** Недописанная новая заявка. Живёт в браузере и переживает F5 и закрытие вкладки. У каждого, кто входит в этом браузере, своя. */
@Injectable({ providedIn: 'root' })
export class Drafts {
  private readonly session = inject(Session);

  /** null — черновика нет или в хранилище лежит что-то непонятное. */
  read(): IssueDraft | null {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(this.key) ?? 'null');
      return isDraft(value) ? value : null;
    } catch {
      return null;
    }
  }

  /** Пустая форма — не черновик. */
  write(draft: IssueDraft): void {
    if (draft.title.trim() || draft.description.trim()) localStorage.setItem(this.key, JSON.stringify(draft));
    else this.clear();
  }

  clear(): void {
    localStorage.removeItem(this.key);
  }

  private get key(): string {
    return `issue-draft:${this.session.user()?.login ?? ''}`;
  }
}

function isDraft(value: unknown): value is IssueDraft {
  return typeof value === 'object' && value !== null
    && 'title' in value && typeof value.title === 'string'
    && 'description' in value && typeof value.description === 'string'
    && 'priority' in value && PRIORITIES.some(priority => priority === value.priority);
}
