import type { IssueDraft } from './models';
import { newKey } from './new-key';

/** Ключи, по которым сервер узнаёт повтор того же запроса. Живут вместе со страницей: заявку создали — страница закрылась. */
export class CreationKeys {
  private readonly keys = new Map<string, string>();

  /** Для того же черновика — тот же ключ, даже если между попытками пробовали другой. */
  for(draft: IssueDraft): string {
    const text = JSON.stringify([draft.title, draft.description, draft.priority]);
    const key = this.keys.get(text) ?? newKey();
    this.keys.set(text, key);
    return key;
  }
}
