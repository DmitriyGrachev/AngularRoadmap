import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, contentChildren, ElementRef, input, model, viewChildren } from '@angular/core';
import { Tab } from './markers';

/** Вкладки. Содержимое — образцы с меткой tab. */
@Component({
  selector: 'tab-group',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="tablist" [attr.aria-label]="label()" (keydown)="move($event)">
      @for (tab of tabs(); track $index) {
        <button #button type="button" role="tab" [attr.aria-selected]="$index === selected()" [tabIndex]="$index === selected() ? 0 : -1" (click)="selected.set($index)">{{ tab.tab() }}</button>
      }
    </div>
    <div role="tabpanel">
      @if (tabs()[selected()]; as tab) {
        <ng-container *ngTemplateOutlet="tab.template" />
      }
    </div>
  `,
})
export class TabGroup {
  /** Название набора вкладок для вспомогательных технологий. */
  readonly label = input.required<string>();
  readonly selected = model(0);

  protected readonly tabs = contentChildren(Tab);
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>('button');

  protected move(event: KeyboardEvent): void {
    const last = this.tabs().length - 1, now = this.selected();
    const targets: Record<string, number> = { ArrowRight: now === last ? 0 : now + 1, ArrowLeft: now === 0 ? last : now - 1, Home: 0, End: last };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    this.selected.set(next);
    this.buttons()[next].nativeElement.focus();
  }
}
