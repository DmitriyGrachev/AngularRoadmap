import { Observable } from 'rxjs';

/** Обратный отсчёт: сразу from, затем каждые step мс на единицу меньше. После 0 завершается. */
export function countdown(from: number, step = 1000): Observable<number> {
  return new Observable<number>(observer => {
    // Всё, что внутри, выполняется заново для каждого подписчика.
    let left = from;
    const timer = setInterval(() => {
      left -= 1;
      observer.next(left);
      if (left <= 0) observer.complete();
    }, step);
    observer.next(left);
    if (left <= 0) observer.complete();
    // Уборка: выполняется при отписке, а также после complete и error.
    return () => clearInterval(timer);
  });
}
