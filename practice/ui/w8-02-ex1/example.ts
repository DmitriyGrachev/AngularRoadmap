import { Component, inject, Injectable, InjectionToken, input, signal } from '@angular/core';

/** Договор: чем отправляют, решают настройки приложения. */
export abstract class Notifier {
  abstract send(text: string): string;
}

@Injectable()
export class EmailNotifier extends Notifier {
  private readonly sender = inject(SENDER);
  send(text: string): string { return `Письмо (${this.sender}): ${text}`; }
}

@Injectable()
export class QuietNotifier extends Notifier {
  send(text: string): string { return `Никуда не отправлено: ${text}`; }
}

/** Простое значение тоже можно внедрить. Значение по умолчанию — в factory. */
export const SENDER = new InjectionToken<string>('SENDER', { factory: () => 'робот' });

@Component({
  selector: 'notify-button',
  template: `<button type="button" (click)="result.set(notifier.send(text()))">Сообщить</button> {{ result() }}`,
})
export class NotifyButton {
  readonly text = input('заявка закрыта');
  protected readonly notifier = inject(Notifier);
  protected readonly result = signal('');
}

/** Внутри этой рамки действует другая реализация. */
@Component({
  selector: 'quiet-zone',
  providers: [{ provide: Notifier, useClass: QuietNotifier }],
  template: `<ng-content />`,
})
export class QuietZone {}

@Component({
  selector: 'providers-example',
  imports: [NotifyButton, QuietZone],
  providers: [{ provide: Notifier, useClass: EmailNotifier }, { provide: SENDER, useValue: 'служба поддержки' }],
  template: `
    <p><notify-button /></p>
    <quiet-zone><p>Тихая зона: <notify-button /></p></quiet-zone>
  `,
})
export class ProvidersExample {}
