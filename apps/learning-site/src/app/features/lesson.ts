import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CourseService } from '../course.service';
import { Icon } from '../icon';
import { LessonBody } from '../lesson-body';
import { lessonSource, openHeading } from '../lesson-source';
import { TrainingService } from '../training.service';
import { DatePipe } from '@angular/common';
import type { LessonRecord } from '../../../../../shared/domain';

@Component({
  selector: 'app-lesson',
  imports: [RouterLink, Icon, DatePipe, LessonBody],
  template: `
    @if (lesson(); as item) {
      @if (item.readiness === 'planned') {
        <div class="empty-state"><h1>Этот урок готовится</h1><p>{{ item.title }}</p><a routerLink="/roadmap" class="button primary">Выбрать готовый урок</a></div>
      } @else {
        <a routerLink="/roadmap" class="back-link">← К роадмапу</a>
        <div class="lesson-layout">
          <article class="lesson-content">
            <div class="lesson-heading"><div class="lesson-eyeline">Неделя {{ item.week }} <span>·</span> {{ item.id.endsWith('workshop') ? 'Практикум' : 'Урок ' + (+item.id.slice(-2)) }}<span>·</span>{{ course.hours(item.minutes) }}</div><h1>{{ item.title }}</h1><p>{{ item.summary }}</p></div>
            @if (source.loading()) { <div class="loading-state"><span class="loader"></span>Открываем материал…</div> }
            @else if (source.error()) { <div class="notice warning" role="alert">{{ source.error() }}<button class="button secondary" (click)="source.reload()">Повторить</button></div> }
            @else {
              <app-lesson-body [blocks]="source.blocks()" />
              <section class="lesson-completion panel">
                <h2>Остановись и проверь себя</h2>
                <p>Сможешь объяснить механизм и применить его на другом примере? Отметки ниже — твоя оценка понимания, отдельно от результатов тестов.</p>
                <button class="button secondary" [disabled]="!!record()?.readAt" (click)="markRead()"><app-icon name="check" />{{ record()?.readAt ? 'Прочитано' : 'Отметить прочитанным' }}</button>
                <label class="field-label" for="practice-mode">Как получилось выполнить практику?</label>
                <select id="practice-mode" [value]="record()?.practiceMode || ''" (change)="setMode($event)"><option value="" disabled>Пока не отмечено</option><option value="guided">С подсказками</option><option value="independent">Самостоятельно</option></select>
                <label class="checkbox-row"><input type="checkbox" [checked]="!!record()?.masteredAt" (change)="mastery($event)">Могу объяснить и повторить самостоятельно</label>
                @if (record()?.masteredAt) { <p class="small muted">Тема появится в повторении через 2 и 7 дней. Самооценку можно изменить.</p> }
                @if (course.due().some(isCurrent)) {
                  <div class="review-actions"><span>Повторение на новом примере:</span><button class="button secondary" (click)="course.review(item.id, 'remembered')">Вспомнил самостоятельно</button><button class="button quiet" (click)="course.review(item.id, 'repeat')">Нужно повторить</button></div>
                }
              </section>
              <div class="lesson-pagination">
                @if (previous(); as prev) { <a [routerLink]="['/lessons', prev.id]"><span>← Предыдущий урок</span><strong>{{ prev.title }}</strong></a> }
                @if (next(); as nextItem) { <a class="next-link" [routerLink]="['/lessons', nextItem.id]"><span>Следующий урок →</span><strong>{{ nextItem.title }}</strong></a> }
              </div>
            }
          </article>
          <aside class="lesson-rail">
            @if (source.headings().length) {
              <div class="toc"><h2>В этом уроке</h2>@for (heading of source.headings(); track heading.index) { <button [class.subheading]="heading.depth > 2" (click)="openHeading(heading.index)">{{ heading.text }}</button> }</div>
            }
            @for (exercise of exercises(); track exercise.id) {
              <div class="rail-block practice-box"><span class="small muted">Практика в IDE</span><h2>{{ exercise.mode === 'automated' ? 'Проверка решения' : 'Самостоятельная задача' }}</h2><code>{{ exercise.workspacePath }}</code>
                @if (exercise.mode === 'automated') {
                  <div class="command-box"><code>npm.cmd run learn -- check {{ exercise.id }}</code><button class="copy-button" (click)="copy(exercise.id)">{{ copied() === exercise.id ? 'Скопировано' : 'Копировать' }}</button></div>
                  @if (copyFailed() === exercise.id) { <p role="alert">Не удалось скопировать команду. Выдели и скопируй текст вручную.</p> }
                  @if (lastAttempt(exercise.id); as attempt) {
                    <p class="latest-attempt"><strong>Последняя проверка: {{ outcome(attempt.outcome) }}</strong><br><span class="small muted">{{ attempt.finishedAt | date:'dd.MM.yyyy, HH:mm' }} · редакция {{ attempt.assessmentRevision }}</span></p>
                  }
                  <p>После запуска импортируй JSON из папки <code>practice/reports</code>.</p><a routerLink="/progress" class="text-link">Импортировать результат <app-icon name="arrow" /></a>
                } @else { <p>Условия и критерии находятся в тексте. Проверь поведение в браузере и объясни решение.</p> }
              </div>
            }
            @if (tasks(); as count) {
              <div class="rail-block practice-box"><h2>Ещё потренироваться</h2><p>Заданий лаборатории по этой теме: {{ count }}. Они сверх урока: пригодятся, если тема далась трудно, или через неделю для повторения.</p><a routerLink="/training" [queryParams]="{ lesson: item.id }" class="text-link">Открыть задания →</a></div>
            }
          </aside>
        </div>
      }
    } @else { <div class="empty-state"><h1>Урок не найден</h1><p>Проверь адрес или выбери тему в роадмапе.</p><a routerLink="/roadmap" class="button primary">Открыть роадмап</a></div> }
  `
})
export class Lesson {
  course = inject(CourseService);
  training = inject(TrainingService);
  id = toSignal(inject(ActivatedRoute).paramMap.pipe(map(params => params.get('id') ?? '')), { initialValue: '' });
  lesson = computed(() => this.course.lessons().find(lesson => lesson.id === this.id()));
  record = computed<LessonRecord | undefined>(() => this.course.progress().lessonRecords[this.id()]);
  exercises = computed(() => this.course.curriculum()?.exercises.filter(exercise => exercise.lessonId === this.id() && !/^(checks|bug|middle)-/.test(exercise.id)) ?? []);
  tasks = computed(() => this.training.items().filter(item => item.lessonId === this.id()).length);
  previous = computed(() => { const index = this.course.lessons().findIndex(lesson => lesson.id === this.id()); return this.course.lessons().slice(0, index).filter(lesson => lesson.readiness === 'ready').at(-1); });
  next = computed(() => { const index = this.course.lessons().findIndex(lesson => lesson.id === this.id()); return this.course.lessons().slice(index + 1).find(lesson => lesson.readiness === 'ready'); });
  source = lessonSource(computed(() => { const lesson = this.lesson(); return lesson?.readiness === 'ready' ? lesson.contentPath : undefined; }));
  openHeading = openHeading;
  copied = signal('');
  copyFailed = signal('');
  isCurrent = (lesson: { id: string }) => lesson.id === this.id();
  constructor() {
    effect(() => {
      const lesson = this.lesson();
      if (lesson?.readiness === 'ready') untracked(() => this.course.start(lesson.id));
    });
  }
  markRead() { this.course.updateLesson(this.id(), { readAt: new Date().toISOString() }); }
  setMode(event: Event) { this.course.updateLesson(this.id(), { practiceMode: (event.target as HTMLSelectElement).value as 'guided' | 'independent' }); }
  mastery(event: Event) { this.course.updateLesson(this.id(), { masteredAt: (event.target as HTMLInputElement).checked ? new Date().toISOString() : null }); }
  async copy(exerciseId: string) {
    this.copyFailed.set('');
    try { await navigator.clipboard.writeText('npm.cmd run learn -- check ' + exerciseId); this.copied.set(exerciseId); setTimeout(() => this.copied.set(''), 2000); }
    catch { this.copyFailed.set(exerciseId); }
  }
  lastAttempt(exerciseId: string) {
    const revision = this.exercises().find(exercise => exercise.id === exerciseId)?.assessmentRevision;
    return this.course.progress().attempts.filter(attempt => attempt.exerciseId === exerciseId && attempt.assessmentRevision === revision).sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt))[0];
  }
  outcome(value: string) { return ({ passed: 'пройдена', failed: 'есть ошибки', error: 'ошибка запуска', interrupted: 'запуск прерван' } as Record<string, string>)[value] ?? value; }
}
