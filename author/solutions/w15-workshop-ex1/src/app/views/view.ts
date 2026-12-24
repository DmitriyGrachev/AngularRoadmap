import { record, text, type TypeOf } from '../schema';

/** Имя и отбор: часть адреса после «?». Что в ней написано, подборкам знать незачем. */
const viewSchema = record({ id: text, name: text, query: text });
export type View = TypeOf<typeof viewSchema>;

const NAME_LIMIT = 40;

/** Почему так назвать нельзя. Пустая строка — можно. */
export function nameProblem(name: string, others: readonly View[]): string {
  const wanted = name.trim().toLowerCase();
  if (!wanted) return 'Введите название.';
  if (wanted.length > NAME_LIMIT) return `Не длиннее ${NAME_LIMIT} символов.`;
  return others.some(view => view.name.toLowerCase() === wanted) ? 'Такая подборка уже есть.' : '';
}

/** В хранилище может лежать что угодно. Негодные записи пропускаем, остальные нужны человеку. */
export function readViews(storageKey: string): View[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.map(item => viewSchema(item)).filter(result => result.ok).map(result => result.value);
  } catch {
    return [];
  }
}
