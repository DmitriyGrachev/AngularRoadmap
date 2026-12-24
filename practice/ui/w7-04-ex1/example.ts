import { DecimalPipe } from '@angular/common';
import { Component, input, Pipe, type PipeTransform } from '@angular/core';

const UNITS = ['Б', 'КБ', 'МБ', 'ГБ'];

/** Размер файла: 1536 → «1,5 КБ». */
@Pipe({ name: 'fileSize' })
export class FileSizePipe implements PipeTransform {
  private readonly number = new Intl.NumberFormat('ru', { maximumFractionDigits: 1 });

  transform(bytes: number, limit = UNITS.length): string {
    let size = bytes, unit = 0;
    while (size >= 1024 && unit < limit - 1) { size /= 1024; unit++; }
    return `${this.number.format(size)} ${UNITS[unit]}`;
  }
}

/** Файл в списке. Цвет задаёт тот, кто использует компонент: через переменную --file-color. */
@Component({
  selector: 'file-chip',
  imports: [DecimalPipe, FileSizePipe],
  host: { '[class.big]': 'bytes() > 1_000_000' },
  template: `<b>{{ name() }}</b> <span [title]="(bytes() | number) + ' Б'">{{ bytes() | fileSize }}</span>`,
  styles: `
    :host { display: inline-block; margin: 0 8px 8px 0; padding: 4px 12px; border: 1px solid var(--file-color, #526975); border-radius: 16px; }
    :host(.big) { border-width: 3px; }
    span { margin-left: 8px; color: var(--file-color, #526975); }
  `,
})
export class FileChip {
  readonly name = input.required<string>();
  readonly bytes = input.required<number>();
}

@Component({
  selector: 'pipes-example',
  imports: [FileChip],
  template: `
    <file-chip name="письмо.txt" [bytes]="1536" />
    <file-chip name="отчёт.pdf" [bytes]="2_621_440" />
    <file-chip class="attention" name="журнал.log" [bytes]="900_000" />
    <p>Обычный <span>span</span> рядом не изменился.</p>
  `,
  styles: `.attention { --file-color: #b3261e; }`,
})
export class PipesExample {}
