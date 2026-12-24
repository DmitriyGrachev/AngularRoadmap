// Готовый файл: итог занятия w10-05.
import type { Download } from './models';

/** Отдаёт содержимое браузеру: тот скачивает его как обычный файл. */
export function saveFile({ name, content }: Download): void {
  const url = URL.createObjectURL(content), link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Пока адрес жив, содержимое занимает память вкладки. Отпускаем, когда скачивание уже началось.
  setTimeout(() => URL.revokeObjectURL(url));
}
