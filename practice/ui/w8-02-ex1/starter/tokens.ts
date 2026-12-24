import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import type { AuditOptions, AuditSink } from './entry';

/** Функция «который час». */
export const NOW = new InjectionToken<() => number>('NOW'); // TODO: по умолчанию Date.now
export const AUDIT_OPTIONS = new InjectionToken<AuditOptions>('AUDIT_OPTIONS'); // TODO: по умолчанию пять записей
/** Получателей может быть несколько или ни одного. */
export const AUDIT_SINK = new InjectionToken<readonly AuditSink[]>('AUDIT_SINK');

/** Настройка журнала для приложения. */
export function provideAudit(options: AuditOptions, ...sinks: AuditSink[]): EnvironmentProviders {
  return makeEnvironmentProviders([]); // TODO
}
