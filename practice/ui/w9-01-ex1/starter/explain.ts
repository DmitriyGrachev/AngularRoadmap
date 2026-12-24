/** Что сказать человеку о неудавшемся запросе. */
export function explain(error: unknown): string {
  // TODO: договор в README.md
  return String(error);
}
