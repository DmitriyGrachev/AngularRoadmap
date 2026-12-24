import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, inject, Injector, input, output, signal, viewChild, viewChildren } from '@angular/core';
import { ClickOutside } from './click-outside';

export interface MenuItem {
  id: string;
  title: string;
  disabled?: boolean;
}

/** Кнопка с выпадающим списком действий. */
@Component({
  selector: 'menu-button',
  imports: [ClickOutside],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="menu-box" (clickOutside)="opened.set(false)" (keydown.escape)="close()">
      <button #opener type="button" aria-haspopup="menu" [attr.aria-expanded]="opened()" (click)="toggle()">{{ label() }}</button>
      @if (opened()) {
        <div role="menu" [attr.aria-label]="label()" (keydown.arrowdown)="step($event, 1)" (keydown.arrowup)="step($event, -1)">
          @for (item of items(); track item.id) {
            <button #entry type="button" role="menuitem" [disabled]="item.disabled ?? false" (click)="pick(item)">{{ item.title }}</button>
          }
        </div>
      }
    </div>
  `,
})
export class MenuButton {
  readonly label = input.required<string>();
  readonly items = input.required<readonly MenuItem[]>();
  /** id выбранного действия. */
  readonly picked = output<string>();

  protected readonly opened = signal(false);
  private readonly opener = viewChild.required<ElementRef<HTMLButtonElement>>('opener');
  private readonly entries = viewChildren<ElementRef<HTMLButtonElement>>('entry');
  private readonly injector = inject(Injector);

  protected toggle(): void {
    if (this.opened()) { this.close(); return; }
    this.opened.set(true);
    afterNextRender(() => this.enabled()[0]?.focus(), { injector: this.injector });
  }

  protected close(): void {
    this.opened.set(false);
    this.opener().nativeElement.focus();
  }

  protected step(event: Event, shift: 1 | -1): void {
    event.preventDefault();
    const buttons = this.enabled(), at = buttons.findIndex(button => button === document.activeElement);
    buttons[(at + shift + buttons.length) % buttons.length]?.focus();
  }

  protected pick(item: MenuItem): void {
    this.close();
    this.picked.emit(item.id);
  }

  private enabled(): HTMLButtonElement[] {
    return this.entries().map(entry => entry.nativeElement).filter(button => !button.disabled);
  }
}
