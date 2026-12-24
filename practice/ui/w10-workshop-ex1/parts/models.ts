// Готовый файл: чем обмениваются страница и сервер.

/** Так сервер описывает сохранённый файл. */
export interface StoredFile {
  id: string;
  name: string;
  type: string;
  size: number;
  createdAt: string;
}

/** Сколько принимает сервер: 5 МБ. */
export const MAX_FILE_SIZE = 5 * 1024 * 1024;

/** Что происходит с отправкой. */
export type UploadStep =
  | { kind: 'progress'; percent: number }
  | { kind: 'done'; file: StoredFile };

/** Скачанное: имя и содержимое. */
export interface Download {
  name: string;
  content: Blob;
}
