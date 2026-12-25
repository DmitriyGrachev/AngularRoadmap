import type { NewIssue } from './issue';
import { newKey } from './new-key';

/** Ключи, по которым сервер узнаёт повтор того же запроса. */
export class CreationKeys {
  /** Для того же черновика — тот же ключ. */
  for(draft: NewIssue): string {
    // TODO
    return newKey();
  }

  /** Заявка создана. Точно такой же черновик теперь означает ещё одну заявку. */
  done(): void {
    // TODO
  }
}
