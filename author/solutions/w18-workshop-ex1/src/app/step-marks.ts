import { inject, Injectable } from '@angular/core';
import { Autosave } from './autosave';
import { IssueService } from './issue.service';
import type { Step } from './models';
import { ONE_CLICK, type SaveQueue, watchOver } from './save-queue';

/** Отметки «сделано» без ожидания. Очередь одна на заявку: её план меняют только целиком. */
@Injectable({ providedIn: 'root' })
export class StepMarks implements SaveQueue {
  private readonly service = inject(IssueService);
  private readonly queue = new Autosave<Readonly<Record<string, boolean>>>((id, marks) => this.service.markSteps(id, marks), ONE_CLICK);
  readonly states = this.queue.states;

  constructor() {
    watchOver(this.queue);
  }

  change(id: string, step: string, done: boolean): void { this.queue.change(id, { [step]: done }); }
  retry(id: string): void { this.queue.retry(id); }
  undo(id: string): void { this.queue.undo(id); }

  /** Шаги глазами человека: его отметки поверх ответа сервера. */
  seen(id: string, steps: readonly Step[]): readonly Step[] {
    const marks = this.queue.patches().get(id) ?? {};
    return steps.map(step => ({ ...step, done: marks[step.id] ?? step.done }));
  }
}
