import { Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';

/** События браузера в виде Observable. Подписался — слушаем, отписался — перестали. */
export const online$ = new Observable<boolean>(observer => {
  const report = () => observer.next(navigator.onLine);
  console.log('слушаем сеть');
  report();
  window.addEventListener('online', report);
  window.addEventListener('offline', report);
  return () => {
    console.log('больше не слушаем');
    window.removeEventListener('online', report);
    window.removeEventListener('offline', report);
  };
});

@Component({
  selector: 'network-example',
  template: `<p role="status">{{ online() ? 'Сеть есть' : 'Сети нет: ответы сервера не придут' }}</p>`,
})
export class NetworkExample {
  /** Первое значение приходит сразу, поэтому requireSync: undefined в типе не будет. */
  protected readonly online = toSignal(online$, { requireSync: true });
}
