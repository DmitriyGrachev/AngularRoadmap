import { Component, inject } from '@angular/core';
import { FilesBlock } from './files-block';
import { Session } from './parts/session';
import { ReportBlock } from './report-block';
import { SummaryBlock } from './summary-block';

@Component({
  selector: 'cabinet-page',
  imports: [FilesBlock, ReportBlock, SummaryBlock],
  template: `
    <h1>Кабинет</h1>
    <summary-block />
    <files-block />
    @if (session.isAdmin()) { <report-block /> }
  `,
})
export class CabinetPage {
  protected readonly session = inject(Session);
}
