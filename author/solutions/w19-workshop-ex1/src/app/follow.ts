import { defer, map, merge, type Observable, of, startWith, switchMap } from 'rxjs';
import { type Reread, reread } from './reread';

/** По событиям читаем не чаще двух раз в секунду. */
const PAUSE = 500;

/** Чтение. silent — его затеяла сама страница, человек этого не просил. */
export type Read<T> = (silent: boolean) => Observable<T>;

/** Читает сейчас и по каждому поводу. Первого чтения человек ждёт, остальные молчат. */
export function watch<T>(read: Read<T>, reasons$: Observable<unknown>, silent = false): Observable<Reread<T>> {
  return defer(() => {
    let first = !silent;
    return reread(merge(of('начало'), reasons$), () => {
      const answer$ = read(!first);
      first = false;
      return answer$;
    }, PAUSE);
  });
}

/** То же и сразу после каждой своей записи: чтение, которое началось до неё, уже ничего не стоит. */
export function follow<T>(read: Read<T>, reasons$: Observable<unknown>, written$: Observable<unknown>): Observable<Reread<T>> {
  return written$.pipe(
    map(() => true),
    startWith(false),
    switchMap(silent => watch(read, reasons$, silent)),
  );
}
