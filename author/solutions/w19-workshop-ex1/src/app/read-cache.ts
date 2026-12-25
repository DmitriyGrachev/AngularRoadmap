import { catchError, defer, finalize, map, type Observable, of, share, startWith, tap } from 'rxjs';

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

/** Всё об одном ключе. Ответ пишется сюда, а не в словарь: если запись заменили, опоздавший ответ никому не помешает. */
interface Entry<T> { saved?: { readonly value: T; readonly at: number }; load$?: Observable<T> }

export class ReadCache<T> {
  /** Ключи стоят в порядке обращений: первым — тот, о котором дольше всех не спрашивали. */
  private readonly entries = new Map<string, Entry<T>>();

  /** load отдаёт один ответ и завершается, как HttpClient. silent — читает сама страница, человек этого не просил. */
  constructor(
    private readonly load: (key: string, silent: boolean) => Observable<T>,
    private readonly options: CacheOptions,
  ) {}

  read(key: string, silent = false): Observable<Reading<T>> {
    // defer: решение принимается при каждой подписке, а не при вызове read.
    return defer((): Observable<Reading<T>> => {
      const entry = this.entries.get(key) ?? {}, { saved } = entry;
      this.keep(key, entry);
      if (saved && Date.now() - saved.at < this.options.fresh) return of({ kind: 'fresh', value: saved.value });

      const next$ = (entry.load$ ??= this.start(key, entry, silent)).pipe(map((value): Reading<T> => ({ kind: 'fresh', value })));
      if (!saved) return next$;
      return next$.pipe(
        catchError((error: unknown) => of<Reading<T>>({ kind: 'outdated', value: saved.value, error })),
        startWith<Reading<T>>({ kind: 'updating', value: saved.value }),
      );
    });
  }

  /** Значение, которое узнали без чтения: например, из ответа на запись. */
  put(key: string, value: T): void {
    this.keep(key, { saved: { value, at: Date.now() } });
  }

  /** Поправить всё запомненное: стало известно то, чего нет в прежних ответах. */
  revise(change: (value: T, key: string) => T): void {
    for (const [key, { saved }] of [...this.entries]) if (saved) this.entries.set(key, { saved: { ...saved, value: change(saved.value, key) } });
  }

  /** Показать можно, верить нельзя: следующее чтение этих ключей обновит их. Без аргумента — всех. */
  expire(matches: (key: string) => boolean = () => true): void {
    for (const [key, { saved }] of [...this.entries]) {
      if (!matches(key)) continue;
      if (saved) this.entries.set(key, { saved: { value: saved.value, at: -Infinity } });
      else this.entries.delete(key);
    }
  }

  /** Показывать нельзя: следующее чтение этих ключей начнёт с пустого места. */
  forget(matches: (key: string) => boolean = () => true): void {
    for (const key of [...this.entries.keys()].filter(matches)) this.entries.delete(key);
  }

  /** Один запрос на всех, кто ждёт. Последний ушёл — запрос отменён. */
  private start(key: string, entry: Entry<T>, silent: boolean): Observable<T> {
    return defer(() => this.load(key, silent)).pipe(
      tap(value => { entry.saved = { value, at: Date.now() }; }),
      finalize(() => { entry.load$ = undefined; }),
      share(),
    );
  }

  private keep(key: string, entry: Entry<T>): void {
    this.entries.delete(key);
    this.entries.set(key, entry);
    if (this.entries.size > this.options.limit) this.entries.delete([...this.entries.keys()][0]);
  }
}
