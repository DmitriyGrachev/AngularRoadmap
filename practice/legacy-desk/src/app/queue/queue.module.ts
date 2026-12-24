import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../shared/shared.module';
import { QueueFilterComponent } from './queue-filter.component';
import { QueuePageComponent } from './queue-page.component';
import { QueueStoreService } from './queue-store.service';
import { QueueTableComponent } from './queue-table.component';

@NgModule({
  declarations: [QueuePageComponent, QueueFilterComponent, QueueTableComponent],
  imports: [SharedModule, RouterModule.forChild([{ path: '', component: QueuePageComponent }])],
  providers: [QueueStoreService],
})
export class QueueModule {}
