import { inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, map, mergeMap, of, switchMap } from 'rxjs';
import { NoticesActions } from './notices.actions';
import { NoticesApi } from './notices.api';

export const loadList = createEffect(
  (actions = inject(Actions), api = inject(NoticesApi)) => actions.pipe(
    ofType(NoticesActions.pageOpened, NoticesActions.retryClicked),
    // Отказ ловим внутри: снаружи он закончил бы весь эффект.
    switchMap(() => api.list().pipe(
      map(items => NoticesActions.listLoaded({ items })),
      catchError((error: Error) => of(NoticesActions.listFailed({ message: error.message }))),
    )),
  ),
  { functional: true },
);

export const saveRead = createEffect(
  (actions = inject(Actions), api = inject(NoticesApi)) => actions.pipe(
    ofType(NoticesActions.noticeRead),
    mergeMap(({ id }) => api.read(id).pipe(
      map(() => NoticesActions.readSaved({ id })),
      catchError((error: Error) => of(NoticesActions.readFailed({ id, message: error.message }))),
    )),
  ),
  { functional: true },
);

/** Каждое нажатие уже изменило экран, поэтому ни одно нельзя ни отменить, ни пропустить. */
export const saveAll = createEffect(
  (actions = inject(Actions), api = inject(NoticesApi)) => actions.pipe(
    ofType(NoticesActions.allRead),
    mergeMap(({ ids }) => api.readAll(ids).pipe(
      map(() => NoticesActions.allReadSaved({ ids })),
      catchError((error: Error) => of(NoticesActions.allReadFailed({ ids, message: error.message }))),
    )),
  ),
  { functional: true },
);
