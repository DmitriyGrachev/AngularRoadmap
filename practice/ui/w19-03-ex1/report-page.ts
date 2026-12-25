// Готовый файл: страница, которую загружают, только когда она понадобилась.
import { Component } from '@angular/core';
import { releaseName } from './release-name';

@Component({
  selector: 'report-page',
  template: `<h1>Отчёт за день</h1><p>Заказов: 128, возвратов: 3. Считала версия {{ release }}.</p>`,
})
export class ReportPage {
  protected readonly release = releaseName;
}
