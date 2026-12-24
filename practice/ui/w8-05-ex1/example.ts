import { Component, computed, linkedSignal, signal } from '@angular/core';

const WAYS: Record<string, readonly string[]> = {
  Минск: ['Курьер', 'Самовывоз', 'Постамат'],
  Гродно: ['Почта', 'Курьер'],
};

@Component({
  selector: 'delivery-example',
  template: `
    <p>
      @for (name of cities; track name) {
        <button type="button" [attr.aria-pressed]="name === city()" (click)="city.set(name)">{{ name }}</button>
      }
    </p>
    <p>
      @for (way of ways(); track way) {
        <button type="button" [attr.aria-pressed]="way === chosen()" (click)="choose(way)">{{ way }}</button>
      }
    </p>
    <p>linkedSignal: {{ chosen() }}. Обычный signal: {{ remembered() }}.</p>
  `,
})
export class DeliveryExample {
  protected readonly cities = Object.keys(WAYS);
  protected readonly city = signal('Минск');
  /** Выводится из города, вручную не меняется. */
  protected readonly ways = computed(() => WAYS[this.city()]);

  /** Человек может выбрать сам. Но если такого способа в новом городе нет, берём первый. */
  protected readonly chosen = linkedSignal<readonly string[], string>({
    source: this.ways,
    computation: (ways, previous) => previous && ways.includes(previous.value) ? previous.value : ways[0],
  });

  /** Для сравнения: город сменился, а он об этом не знает. */
  protected readonly remembered = signal('Курьер');

  protected choose(way: string): void {
    this.chosen.set(way);
    this.remembered.set(way);
  }
}
