import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import type { AuditOptions, AuditSink } from './entry';

/** Функция «который час». */
export const NOW = new InjectionToken<() => number>('NOW', { factory: () => Date.now });
export const AUDIT_OPTIONS = new InjectionToken<AuditOptions>('AUDIT_OPTIONS', { factory: () => ({ limit: 5 }) });
/** Получателей может быть несколько или ни одного. */
export const AUDIT_SINK = new InjectionToken<readonly AuditSink[]>('AUDIT_SINK');

/** Настройка журнала для приложения. */
export function provideAudit(options: AuditOptions, ...sinks: AuditSink[]): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: AUDIT_OPTIONS, useValue: options },
    sinks.map(sink => ({ provide: AUDIT_SINK, useValue: sink, multi: true })),
  ]);
}
