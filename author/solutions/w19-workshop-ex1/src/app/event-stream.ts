import { Observable } from 'rxjs';

export type StreamEvent =
  /** Соединение открыто. Что случилось, пока его не было, неизвестно. */
  | { readonly kind: 'open' }
  /** Соединения нет. Следующая попытка будет сама. */
  | { readonly kind: 'lost' }
  /** Сервер жив, но отказал: например, закончился вход. Почему, EventSource не говорит. */
  | { readonly kind: 'refused' }
  | { readonly kind: 'message'; readonly data: string };

/** Пауза перед новым соединением: 1, 2, 4… секунды, но не больше 30. */
const pauseAfter = (failures: number) => Math.min(1000 * 2 ** failures, 30_000);

/** События сервера с именем name. Соединение живёт, пока есть подписчик. Тишина дольше silence миллисекунд — обрыв. */
export function eventStream(url: string, name: string, silence: number): Observable<StreamEvent> {
  return new Observable(observer => {
    let source: EventSource;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    let lost = false;

    /** Ждём чего-то одного: либо признака жизни, либо новой попытки. */
    const wait = (ms: number, action: () => void) => {
      clearTimeout(timer);
      timer = setTimeout(action, ms);
    };
    const alive = () => wait(silence, restart);
    const report = () => {
      if (!lost) observer.next({ kind: 'lost' });
      lost = true;
    };
    const restart = () => {
      source.close();
      report();
      wait(pauseAfter(failures++), connect);
    };

    const connect = () => {
      source = new EventSource(url);
      alive();
      source.addEventListener('open', () => {
        failures = 0;
        lost = false;
        alive();
        observer.next({ kind: 'open' });
      });
      source.addEventListener('ping', alive);
      source.addEventListener(name, (event: MessageEvent<string>) => {
        alive();
        observer.next({ kind: 'message', data: event.data });
      });
      // Обрыв браузер чинит сам. Отказ сервера для него окончателен: соединение придётся открыть заново.
      source.addEventListener('error', () => {
        if (source.readyState !== EventSource.CLOSED) { report(); return; }
        restart();
        observer.next({ kind: 'refused' });
      });
    };

    connect();
    return () => {
      clearTimeout(timer);
      source.close();
    };
  });
}
