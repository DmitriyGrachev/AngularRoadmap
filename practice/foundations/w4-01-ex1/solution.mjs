/** Код для прогноза: не меняйте его, а впишите порядок букв в prediction. */
export async function puzzle(print) {
  print('А');
  setTimeout(() => print('Б'), 0);
  const ready = Promise.resolve();
  ready.then(() => print('В'));
  print('Г');
  await ready;
  print('Д');
}

// TODO: например ['А', 'Б', 'В', 'Г', 'Д'] — но это неверно.
export const prediction = [];

/** Promise, который выполняется через ms миллисекунд. */
export function wait(ms) {
  // TODO: оберните setTimeout в new Promise.
}

/**
 * Загружает заявки и показывает состояния экрана через show:
 * { kind: 'loading' }, затем { kind: 'ready', issues }, { kind: 'empty' } или { kind: 'error', message }.
 */
export async function showIssues(load, show) {
  // TODO: сейчас ошибка load останется необработанной, а пустой список выглядит как обычный.
  const issues = load();
  show({ kind: 'ready', issues });
}

/** Вызывает load до успеха, но не больше times раз. Возвращает результат или бросает последнюю ошибку. */
export async function retry(load, times) {
  // TODO: попытки идут по очереди: следующая начинается после отказа предыдущей.
  return load();
}
