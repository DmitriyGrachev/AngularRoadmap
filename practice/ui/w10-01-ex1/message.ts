// Готовый файл: сообщение для человека.
export interface Message {
  id: number;
  kind: 'info' | 'problem';
  text: string;
}
