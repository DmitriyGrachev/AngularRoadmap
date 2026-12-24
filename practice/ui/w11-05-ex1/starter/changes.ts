import type { IssueDraft } from './models';

/** Только те поля, которые отличаются от прежних. У названия пробелы по краям не считаются. */
export function changesOf(before: IssueDraft, draft: IssueDraft): Partial<IssueDraft> {
  return draft; // TODO
}
