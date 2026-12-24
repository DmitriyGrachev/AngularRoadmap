// Готовый файл: кто сейчас работает. На неделе 8 такое состояние переедет в сервис.
import { signal } from '@angular/core';

export type Role = 'USER' | 'ADMIN';

export const currentRole = signal<Role>('USER');
