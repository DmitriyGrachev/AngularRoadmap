import { Component } from '@angular/core';
import { FilesBlock } from './files-block';
import { ReportBlock } from './report-block';
import { SummaryBlock } from './summary-block';

@Component({
  selector: 'cabinet-page',
  imports: [FilesBlock, ReportBlock, SummaryBlock],
  template: `
    <h1>Кабинет</h1>
    <summary-block />
    <files-block />
    <report-block />
  `, // TODO: отчёт нужен не всем
})
export class CabinetPage {}
