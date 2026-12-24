import { LIMIT, type Person, type Task } from './tasks';

/** Сумма всегда считается по задачам: хранить её отдельно значит однажды забыть обновить. */
export function minutesOf(tasks: readonly Task[]): Record<Person, number> {
  const total: Record<Person, number> = { Ольга: 0, Иван: 0, Анна: 0 };
  for (const { person, minutes } of tasks) if (person) total[person] += minutes;
  return total;
}

/** Новый план или причина отказа. Нечего менять — тот же самый массив. */
export function assign(tasks: readonly Task[], id: string, person: Person | null): readonly Task[] | string {
  const task = tasks.find(task => task.id === id);
  if (!task || task.person === person) return tasks;
  if (person) {
    const free = LIMIT - minutesOf(tasks)[person];
    if (task.minutes > free) return `${person}: свободно ${free} мин, а нужно ${task.minutes}.`;
  }
  return tasks.map(other => other === task ? { ...task, person } : other);
}
