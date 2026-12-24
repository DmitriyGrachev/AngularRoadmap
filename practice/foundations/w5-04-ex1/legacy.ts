// Старый код: он компилируется, только пока выключены строгие проверки.
// Включите их в tsconfig.json и исправьте то, что найдёт компилятор. Поведение для верных данных не меняйте.

export class Timer {
  private handle: number;

  start(action: () => void, ms: number) {
    this.handle = setInterval(action, ms);
  }

  stop() {
    clearInterval(this.handle);
  }
}

export class LoggedTimer extends Timer {
  stop() {
    console.log('таймер остановлен');
    super.stop();
  }
}

/** 'Анна Белова' → 'АБ' */
export function initials(name) {
  return name.split(' ').map(part => part[0]).join('');
}

/** Цена в копейках по каталогу в рублях. Цены нет — undefined. */
export function kopecks(prices: Map<string, number>, id: string) {
  return prices.get(id) * 100;
}

export function sizeName(count: number): string {
  if (count > 100) return 'большой';
  if (count > 10) return 'средний';
}
