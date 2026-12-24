import { Pipe, type PipeTransform } from '@angular/core';

/** Сколько времени прошло: {{ createdAt | timeAgo:now() }} → «5 минут назад». */
@Pipe({ name: 'timeAgo' })
export class TimeAgoPipe implements PipeTransform {
  /** `now` — текущее время в миллисекундах. Почему его передают снаружи, объяснено в уроке. */
  transform(value: string, now: number): string {
    return value; // TODO
  }
}
