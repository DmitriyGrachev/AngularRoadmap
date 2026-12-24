import { type Schema, text } from './schema';

/** Рукописная модель: о ней сервер ничего не знает. */
export interface Issue {
  id: string;
  title: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'DONE';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  createdAt: string;
}
export interface IssuePage { items: Issue[]; total: number; page: number; size: number }

// TODO: опишите заявку и страницу схемами, а типы Issue и IssuePage получите из них
export const issueSchema = text;
export const pageOf = <T>(item: Schema<T>) => item;
export const issuePageSchema = pageOf(issueSchema);
