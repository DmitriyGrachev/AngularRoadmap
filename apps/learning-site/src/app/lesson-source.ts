import { effect, signal, type Signal } from '@angular/core';
import { lessonBlocks, type Block, type Heading } from './lesson-blocks';

/** Loads the Markdown file named by `path` and divides it into blocks. Call it where `effect` is allowed. */
export function lessonSource(path: Signal<string | undefined>) {
  const blocks = signal<Block[]>([]), headings = signal<Heading[]>([]), loading = signal(false), error = signal(''), attempt = signal(0);
  effect(cleanup => {
    attempt();
    const file = path();
    if (!file) return;
    const controller = new AbortController();
    cleanup(() => controller.abort());
    loading.set(true); error.set(''); blocks.set([]); headings.set([]);
    void (async () => {
      try {
        const response = await fetch(file, { signal: controller.signal });
        if (!response.ok) throw new Error('Не удалось прочитать урок. Проверь, что учебный сайт запущен.');
        const parts = lessonBlocks(await response.text(), new URL(file, document.baseURI).href);
        if (!controller.signal.aborted) { blocks.set(parts.blocks); headings.set(parts.headings.filter(heading => heading.depth <= 3)); }
      } catch (failure) { if (!controller.signal.aborted) error.set(failure instanceof Error ? failure.message : 'Ошибка загрузки урока.'); }
      finally { if (!controller.signal.aborted) loading.set(false); }
    })();
  });
  return { blocks, headings, loading, error, reload: () => attempt.update(value => value + 1) };
}

/** Moves the reader and the keyboard to a heading of the open text. */
export function openHeading(index: number) {
  const heading = document.querySelectorAll<HTMLElement>('.lesson-prose :is(h1,h2,h3,h4,h5,h6)')[index];
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
}
