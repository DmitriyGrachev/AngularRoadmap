import { debounceTime, distinctUntilChanged, map, type Observable, of, switchMap } from 'rxjs';
import { type LoadState, toLoadState } from './load-state';
import type { Issue, Page } from './models';

/** idle — искать пока нечего. */
export type SearchState = { kind: 'idle' } | LoadState<Page<Issue>>;

/** Превращает набранный текст в состояния поиска. find отправляет запрос, pause — сколько миллисекунд ждать после последней буквы. */
export function searchStates(text$: Observable<string>, find: (q: string) => Observable<Page<Issue>>, pause = 300): Observable<SearchState> {
  return text$.pipe(
    debounceTime(pause),
    map(text => text.trim()),
    distinctUntilChanged(),
    // Короткий текст тоже проходит дальше: он должен отменить прежний запрос и убрать прежний результат.
    switchMap(q => q.length < 2 ? of<SearchState>({ kind: 'idle' }) : toLoadState(find(q))),
  );
}
