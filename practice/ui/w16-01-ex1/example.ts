// Готовый файл: разобранный пример. Кэш из трёх строк: Map и shareReplay.
import { type Observable, shareReplay } from 'rxjs';

export class SimpleCache<T> {
  private readonly answers = new Map<string, Observable<T>>();

  constructor(private readonly load: (key: string) => Observable<T>) {}

  read(key: string): Observable<T> {
    const known = this.answers.get(key) ?? this.load(key).pipe(shareReplay(1));
    this.answers.set(key, known);
    return known;
  }

  forget(): void { this.answers.clear(); }
}
