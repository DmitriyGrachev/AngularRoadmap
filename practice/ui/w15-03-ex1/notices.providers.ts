// Готовый файл: что добавить в приложение, чтобы функция заработала. Новый эффект из notices.effects.ts попадает сюда сам.
import { type EnvironmentProviders } from '@angular/core';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import * as noticesEffects from './notices.effects';
import { noticesFeature } from './notices.feature';

export const noticesProviders: EnvironmentProviders[] = [provideState(noticesFeature), provideEffects(noticesEffects)];
