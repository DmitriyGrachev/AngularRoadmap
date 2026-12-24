import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AgePipe } from './age.pipe';
import { StatusBadgeComponent } from './status-badge.component';
import { StatusNamePipe } from './status-name.pipe';

@NgModule({
  declarations: [StatusBadgeComponent, StatusNamePipe, AgePipe],
  imports: [CommonModule],
  exports: [CommonModule, FormsModule, StatusBadgeComponent, StatusNamePipe, AgePipe],
})
export class SharedModule {}
