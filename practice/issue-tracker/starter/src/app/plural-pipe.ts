// Готовый файл: pipe из недели 7. Можно заменить своим.
import { Pipe, type PipeTransform } from '@angular/core';

/** Число с подходящим словом: {{ 5 | plural:'заявка':'заявки':'заявок' }} → «5 заявок». */
@Pipe({ name: 'plural' })
export class PluralPipe implements PipeTransform {
  private readonly rules = new Intl.PluralRules('ru');

  transform(count: number, one: string, few: string, many: string): string {
    const form = this.rules.select(count);
    return `${count} ${form === 'one' ? one : form === 'many' ? many : few}`;
  }
}
