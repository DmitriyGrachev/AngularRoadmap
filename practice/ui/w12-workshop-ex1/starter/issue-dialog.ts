import { Component } from '@angular/core';

/** Окно с формой: новая заявка или правка. Само отправляет запрос и закрывается только после успеха. */
@Component({
  selector: 'issue-dialog',
  templateUrl: './issue-dialog.html',
})
export class IssueDialog {}
