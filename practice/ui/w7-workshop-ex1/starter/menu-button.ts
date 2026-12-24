import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface MenuItem {
  id: string;
  title: string;
  disabled?: boolean;
}

/** Кнопка с выпадающим списком действий. */
@Component({
  selector: 'menu-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `TODO: меню`,
})
export class MenuButton {
  readonly label = input.required<string>();
  readonly items = input.required<readonly MenuItem[]>();
}
