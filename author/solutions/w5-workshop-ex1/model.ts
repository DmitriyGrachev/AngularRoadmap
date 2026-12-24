export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Issue {
  id: string;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  createdAt: string;
}

export type NewIssue = Pick<Issue, 'title' | 'description' | 'priority'>;
export type IssuePatch = Partial<Pick<Issue, 'title' | 'status' | 'priority'>>;

export interface Page<T> {
  items: T[];
  total: number;
}

export interface IssueQuery {
  status?: Status;
  q?: string;
  page?: number;
}

export type ListState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; issues: readonly Issue[]; total: number }
  | { kind: 'failed'; message: string };
