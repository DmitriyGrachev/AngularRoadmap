import { createFeature, createReducer, createSelector, on } from '@ngrx/store';
import { type Filter, NoticesActions } from './notices.actions';
import type { Notice } from './notices.api';

export interface NoticesState {
  readonly kind: 'loading' | 'ready' | 'failed';
  readonly items: readonly Notice[];
  readonly unread: number;
  readonly filter: Filter;
  /** Почему не вышло. Пустая строка — всё хорошо. */
  readonly message: string;
}

const initial: NoticesState = { kind: 'loading', items: [], unread: 0, filter: 'all', message: '' };

export const noticesFeature = createFeature({
  name: 'notices',
  reducer: createReducer(
    initial,
    on(NoticesActions.pageOpened, NoticesActions.retryClicked, state => ({ ...state, kind: 'loading', message: '' })),
    on(NoticesActions.listLoaded, (state, { items }) => ({ ...state, kind: 'ready', items, unread: items.filter(item => !item.read).length })),
    on(NoticesActions.listFailed, (state, { message }) => ({ ...state, kind: 'failed', message })),
    on(NoticesActions.filterChanged, (state, { filter }) => ({ ...state, filter })),
    on(NoticesActions.noticeArrived, (state, { notice }) => ({ ...state, items: [notice, ...state.items] })),
    // Отмечаем сразу, не дожидаясь сервера.
    on(NoticesActions.noticeRead, (state, { id }) => ({
      ...state,
      message: '',
      unread: state.unread - 1,
      items: state.items.map(item => item.id === id ? { ...item, read: true } : item),
    })),
    on(NoticesActions.readFailed, (state, { message }) => ({ ...state, message })),
  ),
  extraSelectors: ({ selectItems, selectFilter }) => ({
    selectVisible: createSelector(selectItems, selectFilter, (items, filter) => filter === 'unread' ? items.filter(item => !item.read) : items),
  }),
});
