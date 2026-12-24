import { Pipe, PipeTransform } from '@angular/core';

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;

/** Сколько прошло с указанного времени: «12 мин», «5 ч», «3 дн.». */
@Pipe({ name: 'age', standalone: false })
export class AgePipe implements PipeTransform {
  transform(since: string, now = Date.now()): string {
    const passed = now - Date.parse(since);
    if (passed < MINUTE) return 'только что';
    if (passed < HOUR) return `${Math.floor(passed / MINUTE)} мин`;
    if (passed < DAY) return `${Math.floor(passed / HOUR)} ч`;
    return `${Math.floor(passed / DAY)} дн.`;
  }
}
