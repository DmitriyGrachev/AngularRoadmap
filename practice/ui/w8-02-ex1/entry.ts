/** Запись журнала. */
export interface Entry {
  /** Время в миллисекундах. */
  at: number;
  text: string;
}

export interface AuditOptions {
  /** Сколько последних записей хранить. */
  limit: number;
}

/** Получатель записи: консоль, сервер, файл. */
export type AuditSink = (entry: Entry) => void;
