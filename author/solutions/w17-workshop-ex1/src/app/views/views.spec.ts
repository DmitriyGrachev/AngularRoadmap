import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { provideViews, ViewsBar, viewsRoutes } from './index';

const KEY = 'book-views';
const view = (name: string, author: string) => ({ id: name, name, query: `author=${author}` });

/** Другое приложение. Подборки не знают о заявках, поэтому и тестам они не нужны. */
@Component({ selector: 'app-books', imports: [ViewsBar], template: '<views-bar />' })
class Books {}

/** Страница по адресу. stored — что уже лежит в хранилище браузера. */
async function open(url: string, stored?: unknown) {
  if (stored !== undefined) localStorage.setItem(KEY, JSON.stringify(stored));
  TestBed.configureTestingModule({
    providers: [provideRouter([{
      path: '',
      providers: [provideViews({ path: '/books', storageKey: KEY, describe: params => params.get('author') ? `author=${params.get('author')}` : '' })],
      children: [{ path: 'books', component: Books }, { path: 'my', children: viewsRoutes }],
    }])],
  });
  const harness = await RouterTestingHarness.create(url);
  await harness.fixture.whenStable();
  const all = <T extends HTMLElement = HTMLElement>(selector: string) => [...harness.routeNativeElement!.ownerDocument.querySelectorAll<T>(selector)];
  return {
    all,
    texts: (selector: string) => all(selector).map(element => element.textContent.trim()),
    names: () => all<HTMLInputElement>('.view-name').map(field => field.value),
    settled: () => harness.fixture.whenStable(),
    async press(selector: string, index = 0) {
      all(selector)[index].click();
      await harness.fixture.whenStable();
    },
    async save(name: string) {
      all<HTMLInputElement>('[name=view-name]')[0].value = name;
      await this.press('.view-save button');
    },
  };
}

describe('Подборки', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('сохраняют нынешний отбор и отмечают его', async () => {
    const page = await open('/books?author=Gogol&page=3');
    await page.save('  Гоголь ');

    expect(page.texts('.view-link[aria-current]')).toEqual(['Гоголь']);
    expect(page.all('.view-link')[0].getAttribute('href')).toBe('/books?author=Gogol');
    expect(page.all('.view-save').length).toBe(0);
  });

  it('без отбора сохранять нечего', async () => {
    const page = await open('/books?page=3', [view('Чехов', 'Chekhov')]);
    expect(page.all('.view-save').length).toBe(0);
    expect(page.all('.view-link[aria-current]').length).toBe(0);
  });

  it.each([['', 'Введите название.'], ['я'.repeat(41), 'Не длиннее 40 символов.'], [' чехов ', 'Такая подборка уже есть.']])('имя «%s» не подходит', async (name, problem) => {
    const page = await open('/books?author=Gogol', [view('Чехов', 'Chekhov')]);
    await page.save(name);
    expect(page.texts('.view-problem')).toEqual([problem]);
    expect(page.texts('.view-link')).toEqual(['Чехов']);
  });

  it('негодная запись в хранилище не мешает остальным', async () => {
    const page = await open('/my', [view('Чехов', 'Chekhov'), { id: 1 }, null, view('Гоголь', 'Gogol')]);
    expect(page.names()).toEqual(['Чехов', 'Гоголь']);
  });

  it('удалённая возвращается на своё место', async () => {
    const page = await open('/my', [view('Чехов', 'Chekhov'), view('Гоголь', 'Gogol'), view('Бунин', 'Bunin')]);
    await page.press('.view-remove', 1);
    expect(page.names()).toEqual(['Чехов', 'Бунин']);

    await page.press('.view-undo');
    expect(page.names()).toEqual(['Чехов', 'Гоголь', 'Бунин']);
  });

  it('видят изменения другой вкладки', async () => {
    const page = await open('/my', [view('Чехов', 'Chekhov')]);
    localStorage.setItem(KEY, JSON.stringify([view('Гоголь', 'Gogol')]));
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    await page.settled();
    expect(page.names()).toEqual(['Гоголь']);
  });
});
