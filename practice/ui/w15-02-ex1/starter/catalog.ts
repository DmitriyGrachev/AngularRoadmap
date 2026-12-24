import { Component, computed, signal } from '@angular/core';
import { CompareButton } from './compare';
import { type CatalogQuery, type Kind, KIND_LABELS, KINDS, search, SORT_LABELS, SORTS } from './items';

/** TODO: фильтр живёт в памяти. Обновите страницу, нажмите «Назад» или отправьте ссылку — он пропал. */
@Component({ selector: 'catalog-page', imports: [CompareButton], templateUrl: './catalog.html' })
export class Catalog {
  protected readonly kinds = KINDS;
  protected readonly kindLabels = KIND_LABELS;
  protected readonly sorts = SORTS;
  protected readonly sortLabels = SORT_LABELS;

  protected readonly query = signal<CatalogQuery>({ q: '', kind: [], sort: 'name', page: 1 });
  protected readonly found = computed(() => search(this.query()));
  protected readonly draft = signal('');

  protected type(text: string): void {
    this.draft.set(text);
    this.change({ q: text });
  }

  protected toggle(kind: Kind): void {
    const chosen = this.query().kind;
    this.change({ kind: chosen.includes(kind) ? chosen.filter(other => other !== kind) : [...chosen, kind] });
  }

  protected reset(): void {
    this.query.set({ q: '', kind: [], sort: 'name', page: 1 });
  }

  protected change(part: Partial<CatalogQuery>): void {
    this.query.update(query => ({ ...query, ...part }));
  }
}
