import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CourseService } from '../course.service';
import { Icon } from '../icon';
import { courseStages, type CourseStage } from '../../../../../shared/course-outline';

@Component({
  selector: 'app-roadmap', imports: [FormsModule, RouterLink, Icon],
  template: `
    <div class="page-heading"><h1>Твой маршрут</h1><p>С нуля во фронтенде к самостоятельным задачам Angular + Java.</p></div>
    <div class="roadmap-toolbar"><div class="course-facts"><span><strong>{{ course.weeks().length }}</strong> недель</span><span><strong>{{ course.lessons().length }}</strong> занятий и практикумов</span><span><strong>{{ course.totalMinutes() / 60 }}</strong> часов</span></div><label class="search-box"><app-icon name="search" /><input type="search" placeholder="Найти тему в курсе" aria-label="Найти тему в курсе" [ngModel]="search()" (ngModelChange)="search.set($event)"></label></div>
    <section class="course-stages" aria-label="Этапы маршрута">
      @for (item of stages; track item.id) {
        <article class="panel"><span class="lesson-eyeline">Этап {{ $index + 1 }} · недели {{ item.from }}–{{ item.to }} · {{ stageHours(item) }}</span><h2>{{ item.title }}</h2><p>{{ item.topics }}</p><p><strong>Итог:</strong> {{ item.result }}</p>
          @if (firstLesson(item); as first) { <a [routerLink]="['/lessons', first.id]" class="text-link">Начать с первого урока →</a> }
        </article>
      }
    </section>
    <div class="notice"><p>Иди по порядку: каждый урок опирается на предыдущие, и ничего сверх них знать не нужно. Неделя — 15 часов: в неделях 1–13 это пять уроков по 2 часа и практикум на 5, в неделях 14–19 — три урока по 3 часа и практикум на 6. Не успеваешь за неделю — это не долг: просто продолжай со следующего урока.</p>
      <p>Инструменты одни и те же до конца курса: Angular 21, TypeScript 5.9, Material с CDK, Bootstrap, Spring Boot 4 на Java 21. Точные версии закреплены, обновлять их по ходу не нужно. Команды и версии собраны в <a routerLink="/reference">справочнике</a>.</p></div>
    <div class="stage-filter" role="group" aria-label="Этап обучения">
      <button class="button secondary" [attr.aria-pressed]="stage() === 'all'" (click)="stage.set('all')">Весь маршрут</button>
      @for (item of stages; track item.id) { <button class="button secondary" [attr.aria-pressed]="stage() === item.id" (click)="stage.set(item.id)">{{ item.title }} · {{ item.from }}–{{ item.to }}</button> }
    </div>
    @if (visible().length === 0) { <div class="empty-state"><h2>По этому запросу ничего не найдено</h2><p>Попробуй название технологии или другую тему.</p><button class="button secondary" (click)="search.set(''); stage.set('all')">Показать весь курс</button></div> }
    @for (week of visible(); track week.number) {
      <section class="week-section" [id]="'week-' + week.number">
        <div class="week-heading"><span class="week-number">{{ course.weekLabel(week.number) }}</span><div><h2>{{ week.title }}</h2><p>{{ week.description }}</p></div><span class="duration">{{ course.hours(week.minutes) }} + резерв</span></div>
        <div class="lesson-list panel">
          @for (lesson of week.lessons; track lesson.id) {
            @if (lesson.readiness === 'ready') {
              <a class="lesson-row" [routerLink]="['/lessons', lesson.id]">
                <span class="lesson-status" [class.done]="!!course.progress().lessonRecords[lesson.id]?.masteredAt" [class.read]="!!course.progress().lessonRecords[lesson.id]?.readAt">@if (course.progress().lessonRecords[lesson.id]?.masteredAt) { <app-icon name="check" /> } @else { {{ lesson.id.endsWith('workshop') ? '↗' : +lesson.id.slice(-2) }} }</span>
                <div><h3>{{ lesson.title }}</h3><p>{{ lesson.summary }}</p></div><span class="duration">{{ course.hours(lesson.minutes) }}</span><app-icon name="chevron" />
              </a>
            } @else { <div class="lesson-row planned"><span class="lesson-status">·</span><div><h3>{{ lesson.title }}</h3><p>Материал готовится</p></div><span class="duration">{{ course.hours(lesson.minutes) }}</span></div> }
          }
        </div>
      </section>
    }
    <div class="notice">Синий кружок — урок прочитан, галочка — твоя самооценка «могу объяснить и повторить». Открыть можно любой урок; отметки не присваивают профессиональный уровень.</div>
  `
})
export class Roadmap {
  course = inject(CourseService);
  search = signal('');
  stages = courseStages;
  stage = signal('all');
  private inStage = (week: number, stage: CourseStage) => week >= stage.from && week <= stage.to;
  stageHours(stage: CourseStage) { return this.course.hours(this.course.lessons().filter(lesson => this.inStage(lesson.week, stage)).reduce((sum, lesson) => sum + lesson.minutes, 0)); }
  firstLesson(stage: CourseStage) { return this.course.lessons().find(lesson => this.inStage(lesson.week, stage)); }
  visible = computed(() => {
    const query = this.search().trim().toLocaleLowerCase('ru');
    const stage = this.stages.find(item => item.id === this.stage());
    return this.course.weeks().filter(week => !stage || this.inStage(week.number, stage)).map(week => ({ ...week, lessons: week.lessons.filter(lesson => !query || `${lesson.title} ${lesson.summary} ${week.title}`.toLocaleLowerCase('ru').includes(query)) })).filter(week => week.lessons.length);
  });
}
