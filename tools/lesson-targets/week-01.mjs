import { ok, same, target } from './define.mjs';

const clean = node => node.textContent.replace(/\s+/g, ' ').trim();
const only = (document, selector, name) => {
  const found = document.querySelectorAll(selector);
  ok(found.length === 1, `На странице должен быть один элемент ${name}, найдено: ${found.length}.`);
  return found[0];
};
const fields = document => [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]), select, textarea')];

export const week01 = {
  'w1-01-ex1': target({
    card: ({ document }) => {
      same(clean(only(document, 'h1', 'h1')), 'Мои заявки', 'Главный заголовок страницы остаётся один.');
      const card = document.querySelector('main article');
      ok(card, 'Внутри main нужна карточка: элемент article.');
      ok(card.querySelector('h2') && clean(card.querySelector('h2')).length > 3, 'Карточка начинается с заголовка h2 с темой заявки.');
      const paragraphs = [...card.querySelectorAll('p')];
      ok(paragraphs.length >= 2 && paragraphs.every(item => clean(item)), 'В карточке нужны два непустых абзаца p: описание и статус.');
      ok(paragraphs.some(item => item.querySelector('strong') && clean(item.querySelector('strong'))), 'Слово статуса выделите элементом strong внутри абзаца.');
    },
    button: ({ document }) => {
      const button = document.querySelector('main article button');
      ok(button, 'Действие «В работу» — это элемент button внутри карточки, а не ссылка и не окрашенный div.');
      same(clean(button), 'В работу', 'Подпись кнопки — «В работу».');
      same(button.getAttribute('type'), 'button', 'Укажите кнопке type="button".');
    },
    link: ({ document }) => {
      const link = document.querySelector('main article a[href]');
      ok(link, 'В карточке нужна ссылка: элемент a с атрибутом href.');
      const href = link.getAttribute('href');
      ok(/^#.+/.test(href), `Ссылка ведёт к разделу этой же страницы, поэтому href начинается с решётки. Сейчас: «${href}».`);
      const section = document.getElementById(href.slice(1));
      ok(section, `Раздела с id="${href.slice(1)}" на странице нет.`);
      ok(section.tagName === 'SECTION' && !section.closest('article'), 'Подробности — отдельный элемент section после карточки.');
      ok(section.querySelector('h2') && section.querySelector('p') && clean(section.querySelector('p')), 'В разделе нужны заголовок h2 и абзац с текстом.');
    },
  }, { file: 'index.html', kind: 'html' }),
  'w1-02-ex1': target({
    'document-info': ({ document }) => {
      ok(document.documentElement.lang === 'ru', 'Укажите язык документа: атрибут lang="ru" у элемента html.');
      ok(document.title.trim().length >= 5 && document.title.trim() !== 'Document', 'Замените title «Document» на название, по которому вкладку легко найти среди других.');
    },
    landmarks: ({ document }) => {
      const main = only(document, 'main', 'main'), header = only(document, 'body > header', 'header (шапка сайта)');
      only(document, 'body > footer', 'footer (подвал)');
      const nav = document.querySelector('nav');
      ok(nav, 'Ссылки разделов должны лежать в элементе nav.');
      ok(header.contains(nav), 'Навигация по разделам — часть шапки: поместите nav внутрь header.');
      const links = [...nav.querySelectorAll('a[href]')];
      ok(links.length >= 2, 'Разделы «Заявки» и «Отчёты» — это ссылки a с атрибутом href.');
      ok(links.every(link => clean(link)), 'У каждой ссылки должен быть текст.');
      ok(main.querySelector('form') && main.querySelector('table'), 'Таблица и форма — основное содержимое, их место внутри main.');
    },
    headings: ({ document }) => {
      const h1 = only(document, 'h1', 'h1');
      same(clean(h1), 'Заявки команды', 'Главный заголовок страницы — «Заявки команды».');
      ok([...document.querySelectorAll('h2')].some(item => clean(item) === 'Новая заявка'), 'Раздел «Новая заявка» начинается с заголовка h2.');
      const levels = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(item => Number(item.tagName[1]));
      ok(levels.every((level, index) => index === 0 || level - levels[index - 1] <= 1), `Уровни заголовков не должны перескакивать: сейчас ${levels.join(' → ')}.`);
    },
    'issue-table': ({ document }) => {
      const table = document.querySelector('main table');
      ok(table, 'Список заявок — это таблица: нужен элемент table.');
      ok(table.caption && clean(table.caption), 'Добавьте таблице подпись caption: она объясняет, что внутри.');
      const columns = [...(table.tHead?.querySelectorAll('th') ?? [])];
      same(columns.map(clean), ['Номер', 'Тема', 'Срок'], 'В thead нужны три заголовка столбцов th.');
      ok(columns.every(cell => cell.scope === 'col'), 'У заголовков столбцов укажите scope="col".');
      const rows = [...(table.tBodies[0]?.rows ?? [])];
      ok(rows.length >= 2, 'В tbody должны быть обе заявки, по одной строке tr на заявку.');
      ok(rows.every(row => row.cells.length === 3), 'В каждой строке три ячейки: номер, тема, срок.');
      ok(rows.every(row => row.cells[0].tagName === 'TH' && row.cells[0].scope === 'row'), 'Номер — заголовок своей строки: th со scope="row".');
    },
    'field-types': ({ document }) => {
      const form = document.querySelector('main form');
      ok(form, 'Поля новой заявки должны лежать в элементе form.');
      ok(fields(document).every(field => form.contains(field)), 'Все поля новой заявки находятся внутри form.');
      const text = [...form.querySelectorAll('input')].filter(input => input.type === 'text');
      ok(text.some(input => input.required), 'Тема — поле input типа text с атрибутом required.');
      ok(form.querySelector('textarea'), 'Описание бывает длинным: используйте textarea.');
      ok([...form.querySelectorAll('select')].some(select => select.options.length >= 2), 'Категория — список select минимум с двумя option.');
      ok(form.querySelector('input[type="date"]'), 'Срок — поле типа date: браузер сам покажет календарь.');
      ok(form.querySelector('input[type="checkbox"]'), 'Согласие на письмо — флажок checkbox.');
      const unnamed = fields(document).filter(field => !field.name);
      ok(!unnamed.length, `Без name значение поля не попадёт в отправку. Полей без имени: ${unnamed.length}.`);
    },
    labels: ({ document }) => {
      const list = fields(document);
      ok(list.length >= 8, `Сохраните все поля формы: ожидается не меньше 8 элементов ввода, сейчас ${list.length}.`);
      for (const field of list) ok([...(field.labels ?? [])].some(label => clean(label)), `У поля ${field.name || field.type} нет связанной подписи: label с for, равным id поля, или поле внутри label.`);
      const ids = [...document.querySelectorAll('[id]')].map(item => item.id);
      same(ids.length, new Set(ids).size, 'Каждый id на странице должен встречаться один раз.');
    },
    'radio-group': ({ document }) => {
      const radios = [...document.querySelectorAll('input[type="radio"]')];
      ok(radios.length === 3, `У срочности три варианта, найдено переключателей: ${radios.length}.`);
      ok(radios[0].name && new Set(radios.map(radio => radio.name)).size === 1, 'Дайте всем трём переключателям одинаковый name: тогда браузер разрешит выбрать только один.');
      ok(new Set(radios.map(radio => radio.getAttribute('value'))).size === 3 && radios.every(radio => radio.getAttribute('value')), 'У каждого переключателя должно быть своё value: именно оно уйдёт в форму.');
      const group = radios[0].closest('fieldset');
      ok(group && radios.every(radio => group.contains(radio)), 'Соберите переключатели в fieldset.');
      ok(group.querySelector('legend') && clean(group.querySelector('legend')), 'Название группы «Срочность» — это legend внутри fieldset.');
    },
    submit: ({ document }) => {
      const button = [...document.querySelectorAll('form button')].find(item => item.type === 'submit');
      ok(button, 'Внутри формы нужна кнопка button типа submit.');
      same(clean(button), 'Создать заявку', 'Надпись на кнопке сообщает результат.');
    },
  }, { file: 'index.html', kind: 'html' }),
};
