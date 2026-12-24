// Готовый файл: задачи смены и то, что странице нужно от store.
import type { Signal } from '@angular/core';

export const PEOPLE = ['Ольга', 'Иван', 'Анна'] as const;
export type Person = (typeof PEOPLE)[number];
/** person: null — задачу ещё никто не взял. */
export interface Task { readonly id: string; readonly title: string; readonly minutes: number; readonly person: Person | null }

/** Четыре часа на человека. */
export const LIMIT = 240;

export const TASKS: readonly Task[] = [
  { id: 't1', title: 'Разобрать письма за выходные', minutes: 60, person: 'Ольга' },
  { id: 't2', title: 'Выгрузка для бухгалтерии', minutes: 120, person: 'Иван' },
  { id: 't3', title: 'Доступы новому сотруднику', minutes: 30, person: null },
  { id: 't4', title: 'Проверить резервные копии', minutes: 90, person: 'Иван' },
  { id: 't5', title: 'Обновить справку', minutes: 90, person: null },
  { id: 't6', title: 'Созвон с подрядчиком', minutes: 60, person: null },
];

/** Всё, что видит страница. Менять состояние она может только командами. */
export interface PlanView {
  readonly tasks: Signal<readonly Task[]>;
  readonly minutes: Signal<Record<Person, number>>;
  /** Почему не выполнена последняя команда. Пустая строка — всё хорошо. */
  readonly refusal: Signal<string>;
  readonly canUndo: Signal<boolean>;
  readonly canRedo: Signal<boolean>;
  assign(id: string, person: Person | null): void;
  undo(): void;
  redo(): void;
}
