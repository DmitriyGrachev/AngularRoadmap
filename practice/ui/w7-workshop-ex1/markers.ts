// Готовый файл: метки на образцах. Сами ничего не делают, только дают образцу имя.
import { Directive, inject, input, TemplateRef } from '@angular/core';

/** Вид ячейки: <ng-template cellFor="status" let-row>…</ng-template> */
@Directive({ selector: 'ng-template[cellFor]' })
export class CellFor {
  /** Ключ колонки. */
  readonly cellFor = input.required<string>();
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

/** Вкладка: <ng-template tab="Открытые">…</ng-template> */
@Directive({ selector: 'ng-template[tab]' })
export class Tab {
  /** Надпись на вкладке. */
  readonly tab = input.required<string>();
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}
