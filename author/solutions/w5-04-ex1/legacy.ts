export class Timer {
  private handle: number | undefined;

  start(action: () => void, ms: number) {
    this.handle = setInterval(action, ms);
  }

  stop() {
    clearInterval(this.handle);
  }
}

export class LoggedTimer extends Timer {
  override stop() {
    console.log('таймер остановлен');
    super.stop();
  }
}

/** 'Анна Белова' → 'АБ' */
export function initials(name: string): string {
  return name.split(' ').map(part => part[0]).join('');
}

/** Цена в копейках по каталогу в рублях. Цены нет — undefined. */
export function kopecks(prices: Map<string, number>, id: string): number | undefined {
  const price = prices.get(id);
  return price === undefined ? undefined : price * 100;
}

export function sizeName(count: number): string {
  if (count > 100) return 'большой';
  if (count > 10) return 'средний';
  return 'маленький';
}
