import type { Observable } from 'rxjs';
import type { Issue, IssuePage, IssueSource, SaveResult, SaveState } from './models';

/** Страница заявки одним значением. Без самой заявки страницы нет, остальное — по возможности. */
export function loadIssuePage(id: string, source: IssueSource): Observable<IssuePage> {
  // TODO: заявка и комментарии одновременно, автор — когда известна заявка
  throw new Error('loadIssuePage ещё не написана');
}

/** Заявки, в названии которых есть текст. Отмеченные стоят первыми. */
export function visibleIssues(issues$: Observable<readonly Issue[]>, text$: Observable<string>, marked$: Observable<ReadonlySet<string>>): Observable<Issue[]> {
  // TODO: список виден сразу, даже если текста и отметок ещё не было
  throw new Error('visibleIssues ещё не написана');
}

/** Для каждого нажатия — фильтр, который действует в эту минуту. */
export function exportRequests<Filter>(click$: Observable<unknown>, filter$: Observable<Filter>): Observable<Filter> {
  // TODO: смена фильтра сама по себе ничего не выгружает
  throw new Error('exportRequests ещё не написана');
}

/** Кнопка «Сохранить». Пока сохраняем, повторные нажатия не считаются. */
export function saveOnClick(click$: Observable<unknown>, save: () => Observable<unknown>): Observable<SaveState> {
  // TODO: отказ не должен выключить кнопку навсегда
  throw new Error('saveOnClick ещё не написана');
}

/** Правки сохраняются по одной, в том порядке, в котором сделаны. Ни одна не теряется. */
export function saveInOrder(change$: Observable<string>, save: (change: string) => Observable<unknown>): Observable<SaveResult> {
  // TODO: отказ одной правки не останавливает остальные
  throw new Error('saveInOrder ещё не написана');
}
