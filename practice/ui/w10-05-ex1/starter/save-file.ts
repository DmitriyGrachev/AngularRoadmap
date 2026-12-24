import type { Download } from './models';

/** Отдаёт содержимое браузеру: тот скачивает его как обычный файл. */
export function saveFile({ name, content }: Download): void {
  // TODO: временный адрес, ссылка с download, нажатие, освобождение адреса
}
