import { BadResponse } from './bad-response';
import { problemOf } from './problem';

/** Что сказать человеку о неудавшемся запросе. */
export function explain(error: unknown): string {
  if (error instanceof BadResponse) return 'Сервер ответил в незнакомом виде. Обновите страницу: возможно, вышла новая версия.';
  return problemOf(error).text;
}
