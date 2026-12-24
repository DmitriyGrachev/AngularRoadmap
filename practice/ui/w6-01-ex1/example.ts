import { Component } from '@angular/core';

let created = 0;

/** Один класс, но каждый тег <visit-card /> создаёт свой объект. */
@Component({
  selector: 'visit-card',
  template: `<p>Карточка № {{ number }}, создана в {{ time }}</p>`,
})
export class VisitCard {
  readonly number = ++created;
  readonly time = new Date().toLocaleTimeString('ru');
}

/** Разметка и стили в соседних файлах: пути отсчитываются от этого файла. */
@Component({
  selector: 'lesson-example',
  imports: [VisitCard],
  templateUrl: './example.html',
  styleUrl: './example.css',
})
export class LessonExample {
  readonly hall = 'Читальный зал';
}
