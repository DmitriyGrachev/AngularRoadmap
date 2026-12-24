import type { Routes } from '@angular/router';
import { SummaryComponent } from './summary/summary.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'queue' },
  { path: 'queue', loadChildren: () => import('./queue/queue.routes').then(m => m.queueRoutes) },
  { path: 'summary', component: SummaryComponent },
  { path: '**', redirectTo: 'queue' },
];
