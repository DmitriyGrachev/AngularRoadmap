import type { LiveState, Problem } from './load-state';
import type { Issue, Page } from './models';

/** Что видит человек в списке. */
export interface ListView {
  readonly kind: LiveState<unknown>['kind'];
  /** Строки на экране. null — показать нечего. */
  readonly page: Page<Issue> | null;
  /** Ответ с другими строками. Ждёт кнопки «Показать». */
  readonly news: Page<Issue> | null;
  readonly problem: Problem | null;
}
export const NOTHING: ListView = { kind: 'loading', page: null, news: null, problem: null };

export type ListStep = LiveState<Page<Issue>> | { readonly kind: 'show' };

/** Единственное место, где решается, что меняется на экране. Строки двигает только человек: другим отбором или кнопкой «Показать». */
export function advance(view: ListView, step: ListStep): ListView {
  switch (step.kind) {
    // Другой отбор: прежние строки остаются, пока показать больше нечего.
    case 'loading': return { ...view, kind: 'loading', news: null, problem: null };
    case 'updating': return { kind: 'updating', page: step.value, news: null, problem: null };
    case 'ready': return { kind: 'ready', problem: null, ...(isSettled(view) ? refresh(view.page, step.value) : { page: step.value, news: null }) };
    case 'outdated': return { ...view, kind: 'outdated', problem: step };
    case 'failed': return { kind: 'failed', page: null, news: null, problem: step };
    case 'show': return { ...view, page: view.news ?? view.page, news: null };
  }
}

/** Человек уже получил ответ на свой отбор. Всё, что придёт дальше, он не просил. */
function isSettled(view: ListView): view is ListView & { page: Page<Issue> } {
  return view.page !== null && (view.kind === 'ready' || view.kind === 'outdated');
}

/** Новое содержимое — в прежние строки. Другой состав или порядок ждёт человека. */
function refresh(shown: Page<Issue>, answer: Page<Issue>): Pick<ListView, 'page' | 'news'> {
  const sameRows = shown.items.length === answer.items.length && shown.items.every(({ id }, index) => id === answer.items[index].id);
  if (sameRows) return { page: answer, news: null };
  const fresh = new Map(answer.items.map(issue => [issue.id, issue]));
  return { page: { ...shown, items: shown.items.map(issue => fresh.get(issue.id) ?? issue) }, news: answer };
}
