// Готовый файл: заявка с версией и то, что в ней правят.
export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_LABELS: Record<Priority, string> = { LOW: 'Низкая', MEDIUM: 'Обычная', HIGH: 'Высокая' };

export interface Issue {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly status: 'OPEN' | 'IN_PROGRESS' | 'DONE';
  readonly priority: Priority;
  readonly createdAt: string;
  /** Растёт с каждой записанной правкой. */
  readonly version: number;
}

/** Поля, которые правят на странице. */
export type Draft = Pick<Issue, 'title' | 'description' | 'priority'>;
export type Field = keyof Draft;
export const FIELDS = ['title', 'description', 'priority'] as const satisfies readonly Field[];
export const FIELD_NAMES: Record<Field, string> = { title: 'название', description: 'описание', priority: 'срочность' };

export const draftOf = ({ title, description, priority }: Draft): Draft => ({ title, description, priority });

/** Заявка из чужих рук. null — это не заявка. */
export function readIssue(value: unknown): Issue | null {
  if (typeof value !== 'object' || value === null) return null;
  const issue = value as Record<string, unknown>;
  const texts = ['id', 'title', 'description', 'status', 'createdAt'].every(name => typeof issue[name] === 'string');
  return texts && typeof issue['version'] === 'number' && PRIORITIES.some(priority => priority === issue['priority']) ? value as Issue : null;
}
