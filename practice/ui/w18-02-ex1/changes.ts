// Готовый файл: чем набранное отличается от заявки. Знаком вам по неделе 11.
import { type Draft, FIELDS } from './issue';

export function changesOf(base: Draft, draft: Draft): Partial<Draft> {
  return Object.fromEntries(FIELDS.filter(field => draft[field] !== base[field]).map(field => [field, draft[field]]));
}
