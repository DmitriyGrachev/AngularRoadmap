import { afterNextRender, Component, DestroyRef, ElementRef, inject, Injector, model, signal, viewChild } from '@angular/core';

/** Тема, которую правят на месте. Фокус не теряется ни при открытии, ни при закрытии поля. */
@Component({
  selector: 'rename-title',
  template: `
    @if (editing()) {
      <input #field aria-label="Тема" [value]="title()" (keydown.enter)="save(field.value)" (keydown.escape)="close()">
    } @else {
      <button #opener type="button" (click)="open()">{{ title() }} ✎</button>
    }
  `,
})
export class RenameTitle {
  readonly title = model('Не приходит письмо');
  protected readonly editing = signal(false);

  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly opener = viewChild<ElementRef<HTMLButtonElement>>('opener');
  private readonly injector = inject(Injector);

  protected open(): void {
    this.editing.set(true);
    // Поля ещё нет: Angular создаст его при ближайшей отрисовке.
    afterNextRender(() => this.field()?.nativeElement.focus(), { injector: this.injector });
  }

  protected save(value: string): void {
    this.title.set(value.trim() || this.title());
    this.close();
  }

  protected close(): void {
    this.editing.set(false);
    afterNextRender(() => this.opener()?.nativeElement.focus(), { injector: this.injector });
  }
}

/** Таймер живёт ровно столько, сколько компонент. */
@Component({
  selector: 'open-timer',
  template: `<p>Открыто {{ seconds() }} с</p>`,
})
export class OpenTimer {
  protected readonly seconds = signal(0);

  constructor() {
    const timer = setInterval(() => {
      this.seconds.update(value => value + 1);
      console.log('тик');
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}

@Component({
  selector: 'life-example',
  imports: [OpenTimer, RenameTitle],
  template: `
    <p><rename-title /></p>
    <button type="button" (click)="shown.set(!shown())">{{ shown() ? 'Убрать таймер' : 'Показать таймер' }}</button>
    @if (shown()) {
      <open-timer />
    }
  `,
})
export class LifeExample {
  protected readonly shown = signal(false);
}
