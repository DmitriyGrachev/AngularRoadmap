// Готовый файл: разобранный пример. Четыре способа отвечать на поводы не чаще, чем раз в полсекунды.
import { asyncScheduler, auditTime, debounceTime, type MonoTypeOperatorFunction, throttleTime } from 'rxjs';

export const WAYS: Readonly<Record<string, MonoTypeOperatorFunction<number>>> = {
  'debounceTime(500)': debounceTime(500),
  'auditTime(500)': auditTime(500),
  'throttleTime(500)': throttleTime(500),
  'throttleTime(500), оба края': throttleTime(500, asyncScheduler, { leading: true, trailing: true }),
};
