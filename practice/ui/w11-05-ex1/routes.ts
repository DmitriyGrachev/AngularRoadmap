// Готовый файл: адреса страниц.
import type { Routes } from '@angular/router';
import { EditPage } from './edit-page';
import { unsavedChanges } from './guards';
import { IssuePage, IssuesPage } from './pages';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'issues' },
  { path: 'issues', component: IssuesPage, title: 'Заявки' },
  { path: 'issues/:id', component: IssuePage, title: 'Заявка' },
  { path: 'issues/:id/edit', component: EditPage, canDeactivate: [unsavedChanges], title: 'Правка заявки' },
];
