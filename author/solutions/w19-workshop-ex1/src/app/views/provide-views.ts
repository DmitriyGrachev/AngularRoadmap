import { type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { VIEWS_CONFIG, type ViewsConfig } from './views-config';
import { ViewsStore } from './views.store';

/** Подключает подборки к приложению. Маршруты под этими providers видят один и тот же список. */
export const provideViews = (config: ViewsConfig): EnvironmentProviders =>
  makeEnvironmentProviders([{ provide: VIEWS_CONFIG, useValue: config }, ViewsStore]);
