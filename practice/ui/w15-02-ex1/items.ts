// Готовый файл: техника на складе и поиск по ней.
export const KINDS = ['laptop', 'monitor', 'phone', 'printer'] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABELS: Record<Kind, string> = { laptop: 'Ноутбуки', monitor: 'Мониторы', phone: 'Телефоны', printer: 'Принтеры' };

/** Первый порядок — обычный. */
export const SORTS = ['name', 'cheap', 'dear'] as const;
export type Sort = (typeof SORTS)[number];
export const SORT_LABELS: Record<Sort, string> = { name: 'По названию', cheap: 'Сначала дешёвые', dear: 'Сначала дорогие' };

export interface Item { readonly id: string; readonly name: string; readonly kind: Kind; readonly price: number }

const MODELS: Record<Kind, readonly string[]> = {
  laptop: ['Ноутбук Север 14', 'Ноутбук Север 16', 'Ноутбук Берег 13', 'Ноутбук Берег 15'],
  monitor: ['Монитор Кадр 24', 'Монитор Кадр 27', 'Монитор Окно 32'],
  phone: ['Телефон Сигма', 'Телефон Сигма мини', 'Телефон Дельта'],
  printer: ['Принтер Лист', 'Принтер Лист цветной'],
};
export const ITEMS: readonly Item[] = KINDS.flatMap((kind, group) => MODELS[kind].flatMap((name, model) =>
  ['', ' б/у', ' с дефектом'].map((state, grade) => ({ id: `${kind}-${model + 1}${'abc'[grade]}`, name: name + state, kind, price: (9 - group * 2) * 100 + model * 70 - grade * 90 }))));

export const PAGE_SIZE = 8;

/** Что показать. Пустой kind — любые виды техники. */
export interface CatalogQuery { readonly q: string; readonly kind: readonly Kind[]; readonly sort: Sort; readonly page: number }

export function search({ q, kind, sort, page }: CatalogQuery): { items: readonly Item[]; total: number; last: number } {
  const found = ITEMS.filter(item => (!kind.length || kind.includes(item.kind)) && item.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => sort === 'cheap' ? a.price - b.price : sort === 'dear' ? b.price - a.price : a.name.localeCompare(b.name, 'ru'));
  return { items: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: found.length, last: Math.max(1, Math.ceil(found.length / PAGE_SIZE)) };
}
