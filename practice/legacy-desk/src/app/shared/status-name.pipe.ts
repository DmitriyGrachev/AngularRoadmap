import { Pipe, PipeTransform } from '@angular/core';
import { IssueStatus } from '../core/models';

const NAMES: Record<IssueStatus, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };

@Pipe({ name: 'statusName', standalone: false })
export class StatusNamePipe implements PipeTransform {
  transform(status: IssueStatus): string {
    return NAMES[status];
  }
}
