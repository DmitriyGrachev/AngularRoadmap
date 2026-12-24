export interface Issue {
  id: string;
  title: string;
}

type PageType = new () => object;
export const pages = new Map<string, { title: string; type: PageType }>();

/** Готовый декоратор: запоминает класс страницы под её адресом. */
export function Page({ path, title }: { path: string; title: string }) {
  return (type: PageType) => { pages.set(path, { title, type }); };
}

// TODO: пометьте классы декоратором: адреса 'issues' и 'about', заголовки «Заявки» и «О проекте».
export class IssuesPage {
  readonly text = 'Здесь будет список';
}

export class AboutPage {
  readonly text = 'Учебный проект';
}

/** Создаёт страницу по адресу. Неизвестный адрес — ошибка с перечнем известных. */
export function openPage(path: string): object {
  // TODO
  return {};
}

/** Общая часть хранилищ. Что считать правильной записью, решает наследник. */
export abstract class Repository<T extends { id: string }> {
  // TODO: закройте поле от внешнего кода.
  items: T[] = [];

  /** Все записи в порядке добавления, только для чтения. */
  get all(): readonly T[] {
    return this.items;
  }

  find(id: string): T | undefined {
    return this.items.find(item => item.id === id);
  }

  /** Добавляет запись или заменяет запись с тем же id. Неправильная запись — ошибка с объяснением. */
  save(item: T): void {
    // TODO: спросите this.problem(item).
    this.items.push(item);
  }

  // TODO: объявите абстрактный метод problem(item): string | null, видимый только наследникам.
}

/** Хранилище заявок. TODO: предел длины темы — параметр конструктора, по умолчанию 80. */
export class IssueRepository extends Repository<Issue> {
}

/** Текст поля, которое прислало событие. Если событие пришло не от поля ввода, — пустая строка. */
export function textOf(event: Event): string {
  // TODO: у event.target нет value: это может быть любой элемент или null.
  return '';
}

/** Следит за полем input[type="search"] внутри root и передаёт его текст. Возвращает отписку. */
export function bindSearch(root: ParentNode, onSearch: (text: string) => void): () => void {
  // TODO: поля может не быть — тогда ошибка с понятным текстом.
  return () => {};
}
