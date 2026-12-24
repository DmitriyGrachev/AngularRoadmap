import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { Notice } from './notices.api';

export type Filter = 'all' | 'unread';

/** Что случилось. Имя говорит о событии, а не о том, что с ним делать. */
export const NoticesActions = createActionGroup({
  source: 'Уведомления',
  events: {
    'Page Opened': emptyProps(),
    'Retry Clicked': emptyProps(),
    'Filter Changed': props<{ filter: Filter }>(),
    'Notice Read': props<{ id: string }>(),
    'Notice Arrived': props<{ notice: Notice }>(),
    'List Loaded': props<{ items: readonly Notice[] }>(),
    'List Failed': props<{ message: string }>(),
    'Read Saved': props<{ id: string }>(),
    'Read Failed': props<{ id: string; message: string }>(),
    // Номера едут в самом событии: эффект увидит состояние, в котором новых уже нет.
    'All Read': props<{ ids: readonly string[] }>(),
    'All Read Saved': props<{ ids: readonly string[] }>(),
    'All Read Failed': props<{ ids: readonly string[]; message: string }>(),
  },
});
