import { formatDuration } from './duration';
import type { StepDraft } from './models';

/** «Сделано 1 из 3, осталось 20 мин, без оценки: 1». Одни слова и для страницы заявки, и для редактора. */
export function progressOf(steps: readonly Omit<StepDraft, 'id'>[]): string {
  if (steps.length === 0) return 'Шагов пока нет.';
  const left = steps.filter(({ done }) => !done);
  const minutes = left.reduce((total, step) => total + (step.minutes ?? 0), 0);
  // Сумма без этой оговорки обещала бы больше, чем мы знаем.
  const unknown = left.filter(({ minutes }) => minutes === null).length;
  return [
    `Сделано ${steps.length - left.length} из ${steps.length}`,
    ...(minutes ? [`осталось ${formatDuration(minutes)}`] : []),
    ...(unknown ? [`без оценки: ${unknown}`] : []),
  ].join(', ');
}

/** Один и тот же план? Порядок — тоже его часть. */
export function samePlan(one: readonly StepDraft[], other: readonly StepDraft[]): boolean {
  return one.length === other.length && one.every((step, index) => {
    const { id, title, minutes, done } = other[index];
    return step.id === id && step.title === title && step.minutes === minutes && step.done === done;
  });
}
