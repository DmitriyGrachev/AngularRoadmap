// Готовый файл: проверка страницы библиотекой axe-core. Возвращает строки «правило: что не так — где».
import type { Locale } from 'axe-core';

export async function audit(element: Element, options: { contrast?: boolean } = {}): Promise<string[]> {
  const [{ default: axe }, { default: locale }] = await Promise.all([import('axe-core'), import('axe-core/locales/ru.json')]);
  axe.configure({ locale: locale as unknown as Locale });
  // Цвета есть только в настоящем браузере. region — о рамке всей страницы, а здесь её часть.
  const rules = { 'color-contrast': { enabled: options.contrast ?? false }, region: { enabled: false } };
  const { violations } = await axe.run(element, { rules, resultTypes: ['violations'] });
  return violations.map(({ id, help, nodes }) => `${id}: ${help} — ${place(nodes[0].html)}${nodes.length > 1 ? ` и ещё ${nodes.length - 1}` : ''}`);
}

/** Открывающий тег без служебных атрибутов Angular. */
function place(html: string): string {
  return /^<[^>]*>/.exec(html.replace(/ _ng\w+-[\w-]+=""/g, ''))?.[0] ?? html;
}
