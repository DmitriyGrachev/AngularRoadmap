import { computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { setAllEntities, withEntities } from '@ngrx/signals/entities';
import { filter, fromEvent } from 'rxjs';
import { nameProblem, readViews, type View } from './view';
import { VIEWS_CONFIG } from './views-config';

/** Что удалили последним и где оно стояло. */
interface Removed { readonly view: View; readonly index: number }

export const ViewsStore = signalStore(
  withState<{ removed: Removed | null }>({ removed: null }),
  withEntities<View>(),
  withComputed(({ entities }, { path } = inject(VIEWS_CONFIG), router = inject(Router)) => ({
    /** Подборки вместе с готовым адресом для ссылки. */
    links: computed(() => entities().map(view => ({ ...view, address: router.parseUrl(`${path}?${view.query}`) }))),
  })),
  withMethods((store, { storageKey } = inject(VIEWS_CONFIG)) => {
    /** Единственная запись: экран и хранилище получают одно и то же. */
    const commit = (views: View[], removed: Removed | null = null): void => {
      patchState(store, setAllEntities(views), { removed });
      try {
        localStorage.setItem(storageKey, JSON.stringify(views));
      } catch {
        // Хранилище переполнено или запрещено: подборки проживут до закрытия вкладки.
      }
    };

    return {
      /** save и rename отвечают причиной отказа. Пустая строка — получилось. */
      save(name: string, query: string): string {
        const problem = nameProblem(name, store.entities());
        if (!problem) commit([...store.entities(), { id: crypto.randomUUID(), name: name.trim(), query }]);
        return problem;
      },
      rename(id: string, name: string): string {
        const problem = nameProblem(name, store.entities().filter(view => view.id !== id));
        if (!problem) commit(store.entities().map(view => view.id === id ? { ...view, name: name.trim() } : view));
        return problem;
      },
      remove(id: string): void {
        const views = store.entities(), index = views.findIndex(view => view.id === id);
        if (index >= 0) commit(views.filter(view => view.id !== id), { view: views[index], index });
      },
      /** Возвращает последнюю удалённую на прежнее место. */
      undo(): void {
        const removed = store.removed(), views = store.entities();
        if (removed) commit([...views.slice(0, removed.index), removed.view, ...views.slice(removed.index)]);
      },
      load(): void {
        patchState(store, setAllEntities(readViews(storageKey)), { removed: null });
      },
    };
  }),
  withHooks((store, { storageKey } = inject(VIEWS_CONFIG)) => ({
    onInit(): void {
      store.load();
      // Подборки изменила другая вкладка. Без key — хранилище очистили целиком.
      fromEvent<StorageEvent>(window, 'storage').pipe(
        filter(({ key }) => key === storageKey || key === null),
        takeUntilDestroyed(),
      ).subscribe(() => store.load());
    },
  })),
);
