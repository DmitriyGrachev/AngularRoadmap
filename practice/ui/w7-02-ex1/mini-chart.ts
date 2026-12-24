// Готовый файл: маленькая «чужая» библиотека графиков. Она ничего не знает об Angular.
// Имена и вид настроек взяты у ECharts, поэтому обёртка для ECharts выглядит так же.

export interface ChartOption {
  xAxis: { data: readonly string[] };
  series: readonly { type: 'bar'; data: readonly number[] }[];
}

export interface ClickParams {
  /** Номер столбца с нуля. */
  dataIndex: number;
  name: string;
  value: number;
}

const HEIGHT = 200;
const instances = new Map<HTMLElement, Chart>();

export class Chart {
  private option: ChartOption = { xAxis: { data: [] }, series: [] };
  private handlers: ((params: ClickParams) => void)[] = [];
  private disposed = false;

  constructor(private readonly element: HTMLElement) {
    element.addEventListener('click', this.click);
  }

  /** Новые данные. Можно вызывать сколько угодно раз. */
  setOption(option: ChartOption): void {
    this.alive();
    this.option = option;
    this.draw();
  }

  /** Подписка на нажатие по столбцу. */
  on(event: 'click', handler: (params: ClickParams) => void): void {
    this.alive();
    this.handlers.push(handler);
  }

  /** Перерисовать под новую ширину элемента. Сама библиотека за шириной не следит. */
  resize(): void {
    this.alive();
    this.draw();
  }

  /** Освободить элемент и подписки. После этого график использовать нельзя. */
  dispose(): void {
    this.disposed = true;
    this.handlers = [];
    this.element.removeEventListener('click', this.click);
    this.element.replaceChildren();
    instances.delete(this.element);
  }

  private alive(): void {
    if (this.disposed) throw new Error('График уже освобождён: после dispose() его методы не вызывают.');
  }

  private readonly click = (event: Event): void => {
    const bar = event.target instanceof Element ? event.target.closest('[data-index]') : null;
    if (!bar) return;
    const dataIndex = Number(bar.getAttribute('data-index'));
    const params = { dataIndex, name: this.option.xAxis.data[dataIndex], value: this.option.series[0].data[dataIndex] };
    for (const handler of this.handlers) handler(params);
  };

  private draw(): void {
    const width = this.element.clientWidth || 400, names = this.option.xAxis.data, values = this.option.series[0]?.data ?? [];
    const step = width / Math.max(values.length, 1), top = Math.max(...values, 1), area = HEIGHT - 44;
    const svg = node('svg', { width, height: HEIGHT });
    values.forEach((value, index) => {
      const height = Math.round(value / top * area), x = index * step + step * .15;
      svg.append(
        node('rect', { 'data-index': index, x, y: HEIGHT - 22 - height, width: step * .7, height, rx: 3, fill: '#1f7a5a', style: 'cursor: pointer' }),
        node('text', { x: x + step * .35, y: HEIGHT - 28 - height, 'text-anchor': 'middle', 'font-size': 13 }, String(value)),
        node('text', { x: x + step * .35, y: HEIGHT - 5, 'text-anchor': 'middle', 'font-size': 13 }, names[index] ?? ''),
      );
    });
    this.element.replaceChildren(svg);
  }
}

/** Создаёт график внутри готового элемента страницы. */
export function init(element: HTMLElement): Chart {
  if (!(element instanceof HTMLElement)) throw new Error('init: нужен элемент страницы.');
  if (instances.has(element)) throw new Error('init: на этом элементе уже есть график. Сначала dispose().');
  const chart = new Chart(element);
  instances.set(element, chart);
  return chart;
}

export const getInstanceByDom = (element: HTMLElement): Chart | undefined => instances.get(element);

/** Сколько графиков создано и ещё не освобождено. Нужно, чтобы искать утечки. */
export const liveCharts = (): number => instances.size;

function node(name: string, attributes: Record<string, string | number>, text = ''): SVGElement {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  element.textContent = text;
  return element;
}
