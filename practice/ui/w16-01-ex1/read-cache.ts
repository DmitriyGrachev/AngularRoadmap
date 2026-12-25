import type { Observable } from 'rxjs';

/** Что получает читатель. Значение есть всегда, вид говорит, насколько ему верить. */
export type Reading<T> =
  | { readonly kind: 'fresh'; readonly value: T }
  /** Запомненное. Новое уже загружается и придёт следом. */
  | { readonly kind: 'updating'; readonly value: T }
  /** Запомненное. Обновить не вышло. */
  | { readonly kind: 'outdated'; readonly value: T; readonly error: unknown };

export interface CacheOptions {
  /** Сколько миллисекунд запомненному верят без вопросов. */
  readonly fresh: number;
  /** Сколько значений помнить. */
  readonly limit: number;
}

export class ReadCache<T> {
  /** load отдаёт один ответ и завершается, как HttpClient. */
  constructor(
    private readonly load: (key: string) => Observable<T>,
    private readonly options: CacheOptions,
  ) {}

  read(key: string): Observable<Reading<T>> {
    // TODO: запомненное — сразу, запрос — только если он нужен
    throw new Error('read ещё не написан');
  }

  /** Значение, которое узнали без чтения: например, из ответа на запись. */
  put(key: string, value: T): void {
    // TODO
  }

  /** Показать можно, верить нельзя: следующее чтение этих ключей обновит их. Без аргумента — всех. */
  expire(matches: (key: string) => boolean = () => true): void {
    // TODO: запрос, который уже идёт, начался раньше, его ответ тоже не свежий
  }

  /** Показывать нельзя: следующее чтение этих ключей начнёт с пустого места. */
  forget(matches: (key: string) => boolean = () => true): void {
    // TODO
  }
}
