// Готовый файл: итог занятия w11-05.
import type { IssueDraft } from './models';

/** Только те поля, которые отличаются от прежних. У названия пробелы по краям не считаются. */
export function changesOf(before: IssueDraft, draft: IssueDraft): Partial<IssueDraft> {
  const title = draft.title.trim();
  return {
    ...(title === before.title ? {} : { title }),
    // Пустая строка — тоже изменение: человек стёр описание.
    ...(draft.description === before.description ? {} : { description: draft.description }),
    ...(draft.priority === before.priority ? {} : { priority: draft.priority }),
  };
}
