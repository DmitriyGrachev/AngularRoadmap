export async function puzzle(print) {
  print('А');
  setTimeout(() => print('Б'), 0);
  const ready = Promise.resolve();
  ready.then(() => print('В'));
  print('Г');
  await ready;
  print('Д');
}

export const prediction = ['А', 'Г', 'В', 'Д', 'Б'];

export function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function showIssues(load, show) {
  show({ kind: 'loading' });
  try {
    const issues = await load();
    show(issues.length === 0 ? { kind: 'empty' } : { kind: 'ready', issues });
  } catch (error) {
    show({ kind: 'error', message: error.message });
  }
}

export async function retry(load, times) {
  let failure;
  for (let attempt = 1; attempt <= times; attempt += 1) {
    try {
      return await load();
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}
