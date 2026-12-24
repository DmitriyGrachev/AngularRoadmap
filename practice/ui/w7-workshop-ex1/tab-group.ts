import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Вкладки. Содержимое — образцы с меткой tab. */
@Component({
  selector: 'tab-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `TODO: вкладки`,
})
export class TabGroup {
  /** Название набора вкладок для вспомогательных технологий. */
  readonly label = input.required<string>();
}
