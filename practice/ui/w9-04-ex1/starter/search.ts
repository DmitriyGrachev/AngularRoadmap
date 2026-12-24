import { map, mergeMap, type Observable, of } from 'rxjs';
import { type LoadState, toLoadState } from './load-state';
import type { Issue, Page } from './models';

/** idle — искать пока нечего. */
export type SearchState = { kind: 'idle' } | LoadState<Page<Issue>>;

/** Превращает набранный текст в состояния поиска. find отправляет запрос, pause — сколько миллисекунд ждать после последней буквы. */
export function searchStates(text$: Observable<string>, find: (q: string) => Observable<Page<Issue>>, pause = 300): Observable<SearchState> {
  // TODO: договор в README.md
  return text$.pipe(
    map(text => text.trim()),
    mergeMap(q => q ? toLoadState(find(q)) : of<SearchState>({ kind: 'idle' })),
  );
}
