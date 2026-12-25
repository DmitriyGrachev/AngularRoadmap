import type { NewIssue } from './issue';
import { newKey } from './new-key';

/** Ключи, по которым сервер узнаёт повтор того же запроса. */
export class CreationKeys {
  private readonly keys = new Map<string, string>();

  /** Для того же черновика — тот же ключ, даже если между попытками пробовали другой. */
  for(draft: NewIssue): string {
    const text = JSON.stringify([draft.title, draft.description, draft.priority]);
    const key = this.keys.get(text) ?? newKey();
    this.keys.set(text, key);
    return key;
  }

  /** Заявка создана. Точно такой же черновик теперь означает ещё одну заявку. */
  done(): void {
    this.keys.clear();
  }
}
