import { InjectionToken } from '@angular/core';
import type { ParamMap } from '@angular/router';

/** Всё, что подборкам нужно знать о приложении. */
export interface ViewsConfig {
  /** Страница, чей отбор сохраняем: '/issues'. */
  readonly path: string;
  /** Под каким ключом хранить в браузере. */
  readonly storageKey: string;
  /** Отбор в обычном виде: 'status=OPEN&sort=title'. Один отбор — одна строка. Пустая — отбора нет. */
  readonly describe: (params: ParamMap) => string;
}

export const VIEWS_CONFIG = new InjectionToken<ViewsConfig>('Настройки подборок');
