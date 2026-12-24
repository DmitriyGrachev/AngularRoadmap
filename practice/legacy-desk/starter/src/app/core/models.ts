export type IssueStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface Issue {
  id: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  createdAt: string;
}

export interface IssuePage {
  items: Issue[];
  total: number;
}

export interface QueueQuery {
  status: IssueStatus | '';
  q: string;
  /** Счёт с нуля, как у сервера. */
  page: number;
}

export interface QueueState extends IssuePage {
  query: QueueQuery;
  loading: boolean;
  failed: boolean;
}
