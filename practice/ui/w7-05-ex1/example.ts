import { ChangeDetectionStrategy, Component, effect, input, signal } from '@angular/core';

@Component({
  selector: 'eager-names',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `Eager: {{ names().join(', ') }}`,
})
export class EagerNames {
  readonly names = input.required<readonly string[]>();
}

@Component({
  selector: 'push-names',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `OnPush: {{ names().join(', ') }}`,
})
export class PushNames {
  readonly names = input.required<readonly string[]>();
}

/** Нарочно смешаны обычные поля и signal: видно, что обновляется, а что нет. */
@Component({
  selector: 'updates-example',
  imports: [EagerNames, PushNames],
  template: `
    <p><eager-names [names]="names" /></p>
    <p><push-names [names]="names" /></p>
    <p>Таймер: {{ time }}</p>
    <button type="button" (click)="push()">Добавить через push</button>
    <button type="button" (click)="copy()">Добавить копией</button>
    <button type="button" (click)="later()">Через секунду</button>
    <button type="button" (click)="twice()">Записать дважды</button>
  `,
})
export class UpdatesExample {
  protected names = ['Анна'];
  protected time = 'не запускали';
  private readonly count = signal(0);

  constructor() {
    effect(() => console.log('effect: count =', this.count()));
  }

  protected push(): void { this.names.push('Борис'); }
  protected copy(): void { this.names = [...this.names, 'Вера']; }
  protected later(): void { setTimeout(() => { this.time = new Date().toLocaleTimeString('ru'); console.log('поле изменилось:', this.time); }, 1000); }
  protected twice(): void { this.count.update(value => value + 1); this.count.update(value => value + 1); }
}
