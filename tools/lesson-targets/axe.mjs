// Accessibility rules of axe-core for the checks: one short line per violation.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/** Colours need a real browser. `region` is about the frame of a whole page, and a check usually looks at a part of it. */
export async function violations(element) {
  const { default: axe } = await import('axe-core');
  // axe measures letters on a canvas to recognise icon fonts. jsdom cannot draw and says so in the console every time.
  HTMLCanvasElement.prototype.getContext = () => null;
  axe.configure({ locale: JSON.parse(await readFile(fileURLToPath(import.meta.resolve('axe-core/locales/ru.json')), 'utf8')) });
  const found = await axe.run(element, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } }, resultTypes: ['violations'] });
  return found.violations.map(({ id, help, nodes }) => `${id}: ${help} — ${/^<[^>]*>/.exec(nodes[0].html.replace(/ _ng\w+-[\w-]+=""/g, ''))?.[0] ?? nodes[0].html}`);
}
