import { NEVER, type Observable } from 'rxjs';

export type StreamEvent =
  /** Соединение открыто. Что случилось, пока его не было, неизвестно. */
  | { readonly kind: 'open' }
  /** Соединения нет. Следующая попытка будет сама. */
  | { readonly kind: 'lost' }
  | { readonly kind: 'message'; readonly data: string };

/** События сервера с именем name. Соединение живёт, пока есть подписчик. Тишина дольше silence миллисекунд — обрыв. */
export function eventStream(url: string, name: string, silence: number): Observable<StreamEvent> {
  // TODO: new EventSource(url), подписка на его события и порядок после ухода
  return NEVER;
}
