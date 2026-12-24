import { Pipe, type PipeTransform } from '@angular/core';

/** Сколько времени прошло: {{ createdAt | timeAgo:now() }} → «5 минут назад». */
@Pipe({ name: 'timeAgo' })
export class TimeAgoPipe implements PipeTransform {
  private readonly relative = new Intl.RelativeTimeFormat('ru');
  private readonly day = new Intl.DateTimeFormat('ru');

  /** `now` — текущее время в миллисекундах. Почему его передают снаружи, объяснено в уроке. */
  transform(value: string, now: number): string {
    const minutes = Math.floor((now - Date.parse(value)) / 60_000);
    if (minutes < 1) return 'только что';
    if (minutes < 60) return this.relative.format(-minutes, 'minute');
    if (minutes < 24 * 60) return this.relative.format(-Math.floor(minutes / 60), 'hour');
    return this.day.format(new Date(value));
  }
}
