import { Component, OnInit } from '@angular/core';
import { takeUntil } from 'rxjs';
import { BaseComponent } from '../core/base.component';
import { IssueApiService } from '../core/issue-api.service';
import { IssueStatus } from '../core/models';

@Component({
  selector: 'app-summary',
  standalone: false,
  template: `
    <h1>Сводка</h1>
    <p *ngIf="!rows.length">Загружаем…</p>
    <ul class="summary">
      <li *ngFor="let row of rows"><span>{{ row.status | statusName }}</span> <b>{{ row.count }}</b></li>
    </ul>
  `,
})
export class SummaryComponent extends BaseComponent implements OnInit {
  rows: { status: IssueStatus; count: number }[] = [];

  constructor(private api: IssueApiService) {
    super();
  }

  ngOnInit(): void {
    this.api.summary().pipe(takeUntil(this.destroy$)).subscribe(summary => {
      this.rows = (Object.keys(summary) as IssueStatus[]).map(status => ({ status, count: summary[status] }));
    });
  }
}
