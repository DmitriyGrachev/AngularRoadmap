import type { HttpInterceptorFn } from '@angular/common/http';
import { trackBusy } from './busy';
import { requestId } from './request-id';
import { retryReads } from './retry-reads';

/**
 * Порядок важен: запрос проходит список сверху вниз, ответ — снизу вверх.
 * Повтор стоит последним: для человека три попытки — одно ожидание, а для журнала — один номер.
 */
export const interceptors: readonly HttpInterceptorFn[] = [trackBusy, requestId, retryReads];
