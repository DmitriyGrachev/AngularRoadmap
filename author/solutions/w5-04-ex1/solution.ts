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

@Page({ path: 'issues', title: 'Заявки' })
export class IssuesPage {
  readonly text = 'Здесь будет список';
}

@Page({ path: 'about', title: 'О проекте' })
export class AboutPage {
  readonly text = 'Учебный проект';
}

/** Создаёт страницу по адресу. Неизвестный адрес — ошибка с перечнем известных. */
export function openPage(path: string): object {
  const page = pages.get(path);
  if (!page) throw new Error(`Нет страницы «${path}». Известны: ${[...pages.keys()].join(', ')}`);
  return new page.type();
}

/** Общая часть хранилищ. Что считать правильной записью, решает наследник. */
export abstract class Repository<T extends { id: string }> {
  private items: T[] = [];

  /** Все записи в порядке добавления, только для чтения. */
  get all(): readonly T[] {
    return [...this.items];
  }

  find(id: string): T | undefined {
    return this.items.find(item => item.id === id);
  }

  /** Добавляет запись или заменяет запись с тем же id. Неправильная запись — ошибка с объяснением. */
  save(item: T): void {
    const problem = this.problem(item);
    if (problem !== null) throw new Error(problem);
    const known = this.items.some(other => other.id === item.id);
    this.items = known ? this.items.map(other => other.id === item.id ? item : other) : [...this.items, item];
  }

  protected abstract problem(item: T): string | null;
}

export class IssueRepository extends Repository<Issue> {
  constructor(private readonly maxTitle = 80) {
    super();
  }

  protected override problem({ title }: Issue): string | null {
    if (title.trim() === '') return 'Введите тему';
    return title.length > this.maxTitle ? `Тема не длиннее ${this.maxTitle} символов` : null;
  }
}

/** Текст поля, которое прислало событие. Если событие пришло не от поля ввода, — пустая строка. */
export function textOf(event: Event): string {
  return event.target instanceof HTMLInputElement ? event.target.value : '';
}

/** Следит за полем input[type="search"] внутри root и передаёт его текст. Возвращает отписку. */
export function bindSearch(root: ParentNode, onSearch: (text: string) => void): () => void {
  const field = root.querySelector<HTMLInputElement>('input[type="search"]');
  if (!field) throw new Error('На странице нет поля поиска: input[type="search"]');
  const listener = () => onSearch(field.value.trim());
  field.addEventListener('input', listener);
  return () => field.removeEventListener('input', listener);
}
