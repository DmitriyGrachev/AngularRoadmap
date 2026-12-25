// Готовый файл: запросы к серверу.
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Purchase, PurchaseDraft } from './purchase';

@Injectable({ providedIn: 'root' })
export class PurchaseApi {
  private readonly http = inject(HttpClient);

  load(): Observable<Purchase> {
    return this.http.get<Purchase>('/api/purchase');
  }

  /** Заменяет закупку целиком. В ответе те же строки в том же порядке, у новых появились номера. */
  save(draft: PurchaseDraft): Observable<Purchase> {
    return this.http.put<Purchase>('/api/purchase', draft);
  }
}
