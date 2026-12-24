import { inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, map, of, switchMap } from 'rxjs';
import { NoticesActions } from './notices.actions';
import { NoticesApi } from './notices.api';

export const loadList = createEffect(
  (actions = inject(Actions), api = inject(NoticesApi)) => actions.pipe(
    ofType(NoticesActions.pageOpened, NoticesActions.retryClicked),
    switchMap(() => api.list()),
    map(items => NoticesActions.listLoaded({ items })),
    catchError((error: Error) => of(NoticesActions.listFailed({ message: error.message }))),
  ),
  { functional: true },
);

export const saveRead = createEffect(
  (actions = inject(Actions), api = inject(NoticesApi)) => actions.pipe(
    ofType(NoticesActions.noticeRead),
    switchMap(({ id }) => api.read(id).pipe(
      map(() => NoticesActions.readSaved({ id })),
      catchError((error: Error) => of(NoticesActions.readFailed({ id, message: error.message }))),
    )),
  ),
  { functional: true },
);
