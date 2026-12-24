import type { Routes } from '@angular/router';
import { QueuePageComponent } from './queue-page.component';
import { QueueStoreService } from './queue-store.service';

export const queueRoutes: Routes = [
  // Как прежде у модуля: хранилище создаётся при первом заходе и переживает страницу.
  { path: '', component: QueuePageComponent, providers: [QueueStoreService] },
];
