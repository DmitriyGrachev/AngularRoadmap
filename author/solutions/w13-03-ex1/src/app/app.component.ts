import { Component } from '@angular/core';
import { MessageService } from './core/message.service';

@Component({
  selector: 'app-root',
  standalone: false,
  templateUrl: './app.component.html',
})
export class AppComponent {
  constructor(public messages: MessageService) {}
}
