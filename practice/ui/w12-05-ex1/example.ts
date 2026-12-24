import { BreakpointObserver } from '@angular/cdk/layout';
import { OverlayModule } from '@angular/cdk/overlay';
import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

@Component({
  selector: 'overlay-probe',
  imports: [OverlayModule],
  template: `
    <div class="probe">
      <button type="button" cdkOverlayOrigin #origin="cdkOverlayOrigin" [attr.aria-expanded]="open()" (click)="toggle()">Что такое срок ответа?</button>

      <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="origin" [cdkConnectedOverlayOpen]="open()"
        (attach)="add('attach')" (detach)="open.set(false); add('detach')" (overlayOutsideClick)="add('outside: ' + nameOf($event))">
        <p class="hint" role="status">Время, за которое поддержка обещает первый ответ.</p>
      </ng-template>
    </div>

    <p>Экран {{ narrow() ? 'узкий' : 'широкий' }}, граница — 700 px.</p>
    <pre class="preview-log">{{ log().join('\\n') || 'Пока ничего не произошло.' }}</pre>
  `,
  styles: `
    .hint { max-width: 260px; margin: 6px 0; padding: 10px 14px; color: #fff; background: #24404f; border-radius: 8px; }
    .probe .hint { background: #b3261e; }
  `,
})
export class OverlayProbe {
  protected readonly open = signal(false);
  protected readonly log = signal<readonly string[]>([]);
  protected readonly narrow = toSignal(
    inject(BreakpointObserver).observe('(max-width: 700px)').pipe(map(({ matches }) => matches)),
    { initialValue: false },
  );

  protected toggle(): void {
    this.open.update(open => !open);
    this.add(`open = ${this.open()}`);
  }

  protected add(line: string): void {
    this.log.update(lines => [...lines, line]);
  }

  protected nameOf(event: MouseEvent): string {
    return event.target instanceof Element ? event.target.tagName.toLowerCase() : '?';
  }
}
