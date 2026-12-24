import { Component, computed, inject, linkedSignal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { debounceTime, Subject } from 'rxjs';
import { catalogAddress } from './catalog-address';
import { CompareButton } from './compare';
import { type CatalogQuery, type Kind, KIND_LABELS, KINDS, search, SORT_LABELS, SORTS } from './items';

@Component({ selector: 'catalog-page', imports: [CompareButton], templateUrl: './catalog.html' })
export class Catalog {
  protected readonly kinds = KINDS;
  protected readonly kindLabels = KIND_LABELS;
  protected readonly sorts = SORTS;
  protected readonly sortLabels = SORT_LABELS;
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });

  /** Единственный источник: адрес. */
  protected readonly query = computed<CatalogQuery>(() => catalogAddress.read(this.params()));
  protected readonly found = computed(() => search(this.query()));

  /** Текст поля. Пока адрес говорит то же самое, набранное не трогаем: иначе пропал бы пробел перед следующим словом. */
  protected readonly draft = linkedSignal<string, string>({
    source: () => this.query().q,
    computation: (q, previous) => previous?.value.trim() === q ? previous.value : q,
  });
  private readonly typed$ = new Subject<string>();

  constructor() {
    this.typed$.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(q => { if (q === this.draft()) this.change({ q }, true); });
  }

  protected type(text: string): void {
    this.draft.set(text);
    this.typed$.next(text);
  }

  protected toggle(kind: Kind): void {
    const chosen = this.query().kind;
    this.change({ kind: chosen.includes(kind) ? chosen.filter(other => other !== kind) : [...chosen, kind] });
  }

  protected reset(): void {
    this.change({ q: '', kind: [], sort: SORTS[0] });
    this.draft.set('');
  }

  /** Другой отбор начинается с первой страницы. Действие — новая запись в истории, набор текста заменяет прежнюю. */
  protected change(part: Partial<CatalogQuery>, replaceUrl = false): void {
    this.router.navigate([], { queryParams: catalogAddress.write({ page: 1, ...part }), queryParamsHandling: 'merge', replaceUrl });
  }
}
