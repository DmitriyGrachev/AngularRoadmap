import { Directive, OnDestroy } from '@angular/core';
import { Subject } from 'rxjs';

/** Общий предок компонентов с подписками: takeUntil(this.destroy$) снимает их при уничтожении. */
@Directive()
export abstract class BaseComponent implements OnDestroy {
  protected readonly destroy$ = new Subject<void>();

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
