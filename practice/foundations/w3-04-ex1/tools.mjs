/** Функция, которая при каждом вызове возвращает следующее число. */
export function createCounter(start = 1) {
  // TODO: у каждого счётчика своё число.
  return () => start;
}

/** Функция с памятью: для уже встречавшегося аргумента compute не вызывается. */
export function memoize(compute) {
  // TODO: храните ответы в Map; ответом может быть и undefined.
  return compute;
}

/** Вызывает action, когда вызовы прекратились на ms миллисекунд, с аргументами последнего вызова. */
export function debounce(action, ms) {
  // TODO: setTimeout и clearTimeout.
  return action;
}
