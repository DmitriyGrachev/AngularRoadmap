import type { Person, Task } from './tasks';

/** Сумма минут каждого человека. */
export function minutesOf(tasks: readonly Task[]): Record<Person, number> {
  // TODO: посчитайте по задачам
  return { Ольга: 0, Иван: 0, Анна: 0 };
}

/** Новый план или причина отказа. Нечего менять — тот же самый массив. */
export function assign(tasks: readonly Task[], id: string, person: Person | null): readonly Task[] | string {
  // TODO: пока на лимит никто не смотрит
  return tasks.map(task => task.id === id ? { ...task, person } : task);
}
