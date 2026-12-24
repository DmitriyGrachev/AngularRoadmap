import { Component } from '@angular/core';
import { ISSUES } from './issues';

@Component({
  selector: 'issue-summary',
  templateUrl: './issue-summary.html',
})
export class IssueSummary {
  readonly total = ISSUES.length;
  readonly open = ISSUES.filter(issue => issue.status === 'OPEN').length;
}
