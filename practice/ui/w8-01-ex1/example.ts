import { Component, inject, Injectable, input, signal } from '@angular/core';

/** Одна громкость на всё приложение. */
@Injectable({ providedIn: 'root' })
export class Volume {
  private readonly value = signal(5);
  readonly level = this.value.asReadonly();

  change(step: number): void {
    this.value.update(value => Math.min(10, Math.max(0, value + step)));
  }
}

/** Что играет. Области нет: сервис предоставит тот, кому он нужен. */
@Injectable()
export class Track {
  private readonly number = signal(1);
  readonly current = this.number.asReadonly();

  next(): void {
    this.number.update(value => value + 1);
  }
}

@Component({
  selector: 'player-panel',
  providers: [Track],
  template: `
    <p>
      {{ room() }}: дорожка {{ track.current() }}, громкость {{ volume.level() }}
      <button type="button" (click)="track.next()">Дальше</button>
      <button type="button" (click)="volume.change(1)">Громче</button>
    </p>
  `,
})
export class PlayerPanel {
  readonly room = input.required<string>();
  protected readonly track = inject(Track);
  protected readonly volume = inject(Volume);
}

@Component({
  selector: 'players-example',
  imports: [PlayerPanel],
  template: `<player-panel room="Кухня" /> <player-panel room="Зал" />`,
})
export class PlayersExample {}
