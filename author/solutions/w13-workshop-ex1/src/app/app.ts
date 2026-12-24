import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { IssueService } from './issue.service';
import { Saved } from './saved';

/** Рамка приложения: видна на каждой странице. */
@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  templateUrl: './app.html',
})
export class App {
  protected readonly service = inject(IssueService);
  protected readonly saved = inject(Saved);
}
