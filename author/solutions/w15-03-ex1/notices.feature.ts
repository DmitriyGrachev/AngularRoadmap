import { createFeature, createReducer, createSelector, on } from '@ngrx/store';
import { type Filter, NoticesActions } from './notices.actions';
import type { Notice } from './notices.api';

export interface NoticesState {
  readonly kind: 'loading' | 'ready' | 'failed';
  readonly items: readonly Notice[];
  readonly filter: Filter;
  /** Почему не вышло. Пустая строка — всё хорошо. */
  readonly message: string;
}

/** Отметка для одного уведомления или для многих, туда и обратно. */
const mark = (state: NoticesState, ids: readonly string[], read: boolean, message = ''): NoticesState =>
  ({ ...state, message, items: state.items.map(item => ids.includes(item.id) ? { ...item, read } : item) });

const initial: NoticesState = { kind: 'loading', items: [], filter: 'all', message: '' };

export const noticesFeature = createFeature({
  name: 'notices',
  reducer: createReducer(
    initial,
    on(NoticesActions.pageOpened, NoticesActions.retryClicked, state => ({ ...state, kind: 'loading', message: '' })),
    on(NoticesActions.listLoaded, (state, { items }) => ({ ...state, kind: 'ready', items })),
    on(NoticesActions.listFailed, (state, { message }) => ({ ...state, kind: 'failed', message })),
    on(NoticesActions.filterChanged, (state, { filter }) => ({ ...state, filter })),
    on(NoticesActions.noticeArrived, (state, { notice }) => ({ ...state, items: [notice, ...state.items] })),
    // Отмечаем сразу, не дожидаясь сервера. Отказ возвращает ровно то, что отметило это событие.
    on(NoticesActions.noticeRead, (state, { id }) => mark(state, [id], true)),
    on(NoticesActions.readFailed, (state, { id, message }) => mark(state, [id], false, message)),
    on(NoticesActions.allRead, (state, { ids }) => mark(state, ids, true)),
    on(NoticesActions.allReadFailed, (state, { ids, message }) => mark(state, ids, false, message)),
  ),
  extraSelectors: ({ selectItems, selectFilter }) => ({
    selectVisible: createSelector(selectItems, selectFilter, (items, filter) => filter === 'unread' ? items.filter(item => !item.read) : items),
    selectUnreadIds: createSelector(selectItems, items => items.filter(item => !item.read).map(item => item.id)),
  }),
});
