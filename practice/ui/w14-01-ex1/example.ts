// Готовый файл: разобранный пример. Пачками — просто, но каждая пачка ждёт самого медленного.
export async function inBatches<T, R>(items: readonly T[], size: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let start = 0; start < items.length; start += size) {
    results.push(...await Promise.all(items.slice(start, start + size).map(item => worker(item))));
  }
  return results;
}
