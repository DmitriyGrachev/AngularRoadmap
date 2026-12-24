import type { HttpInterceptorFn } from '@angular/common/http';
import { trackBusy } from './busy';
import { requestId } from './request-id';
import { retryReads } from './retry-reads';

/** Порядок важен: запрос проходит список сверху вниз, ответ — снизу вверх. */
export const interceptors: readonly HttpInterceptorFn[] = [retryReads, trackBusy, requestId]; // TODO: верный ли порядок?
