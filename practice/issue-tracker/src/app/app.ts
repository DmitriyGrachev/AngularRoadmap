import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

/** Рамка приложения: видна на каждой странице. */
@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  templateUrl: './app.html',
})
export class App {}
