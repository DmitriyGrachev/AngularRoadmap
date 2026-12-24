import { Pipe, type PipeTransform } from '@angular/core';

/** Число с подходящим словом: {{ 5 | plural:'заявка':'заявки':'заявок' }} → «5 заявок». */
@Pipe({ name: 'plural' })
export class PluralPipe implements PipeTransform {
  transform(count: number, one: string, few: string, many: string): string {
    return `${count} ${many}`; // TODO: выбрать форму
  }
}
