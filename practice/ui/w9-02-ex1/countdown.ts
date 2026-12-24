import { Observable } from 'rxjs';

/** Обратный отсчёт: сразу from, затем каждые step мс на единицу меньше. После 0 завершается. */
export function countdown(from: number, step = 1000): Observable<number> {
  // TODO: договор в README.md
  let left = from;
  const timer = setInterval(() => { left -= 1; }, step);
  return new Observable<number>(observer => {
    observer.next(left);
  });
}
