import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { SlideExample } from './example';

function create(number?: string) {
  TestBed.configureTestingModule({ providers: [provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(SlideExample);
  fixture.componentRef.setInput('number', number);
  return { fixture, http: TestBed.inject(HttpTestingController) };
}

describe('SlideExample', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('просит у сервера одну заявку с нужным номером', async () => {
    const { fixture, http } = create('7');
    await fixture.whenStable();

    const request = http.expectOne('/api/issues?page=6&size=1');
    request.flush({ items: [{ title: 'Седьмая' }] });
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toBe('7: Седьмая');
  });

  it('новый номер отменяет прежний запрос', async () => {
    const { fixture, http } = create('1');
    await fixture.whenStable();
    const first = http.expectOne('/api/issues?page=0&size=1');

    fixture.componentRef.setInput('number', '2');
    await fixture.whenStable();

    expect(first.cancelled).toBe(true);
    http.expectOne('/api/issues?page=1&size=1').flush({ items: [] });
  });
});
