// Открывает работу в рамках разной ширины и измеряет её так, как видит браузер.
// Файл служебный: менять его для выполнения заданий не нужно.

const style = `
  body { max-width: 900px; margin: 32px auto; padding: 0 20px; font: 17px/1.5 system-ui, sans-serif; color: #1b2733; }
  li { margin: 10px 0; list-style: none; padding: 10px 14px; border-left: 5px solid; background: #f4f6f8; }
  li.passed { border-color: #1c8752; } li.failed { border-color: #c23b22; } li p { margin: 4px 0 0; }
  ul { padding: 0; } button { font: inherit; padding: 8px 16px; }
  .frame { overflow: hidden; border: 1px solid #b9c5cd; margin: 8px 0 24px; } iframe { border: 0; background: #fff; transform-origin: 0 0; }
`;

const inspector = (frame, width) => {
  const win = frame.contentWindow, doc = frame.contentDocument;
  const fail = message => { throw new Error(message); };
  const one = selector => doc.querySelector(selector) ?? fail(`На странице нет элемента ${selector}.`);
  const view = {
    width, win, doc, one, fail,
    all: selector => [...doc.querySelectorAll(selector)],
    ok: (value, message) => { if (!value) fail(message); },
    near: (a, b, tolerance = 2) => Math.abs(a - b) <= tolerance,
    rect: target => (typeof target === 'string' ? one(target) : target).getBoundingClientRect(),
    css: (target, property) => win.getComputedStyle(typeof target === 'string' ? one(target) : target).getPropertyValue(property),
    rules: () => [...doc.styleSheets].flatMap(function read(sheet) { return [...sheet.cssRules].flatMap(rule => [rule, ...(rule.cssRules ? read(rule) : [])]); }),
    noOverflow: () => {
      const extra = doc.documentElement.scrollWidth - doc.documentElement.clientWidth;
      if (extra > 1) {
        const wide = [...doc.body.querySelectorAll('*')].filter(item => item.getBoundingClientRect().right > doc.documentElement.clientWidth + 1).at(-1);
        fail(`При ширине ${width} px страница шире экрана на ${extra} px.${wide ? ` Выходит за край: ${wide.tagName.toLowerCase()}${wide.className ? `.${String(wide.className).split(' ')[0]}` : ''}.` : ''}`);
      }
    },
    settle: () => new Promise(resolve => win.requestAnimationFrame(() => win.requestAnimationFrame(resolve))),
  };
  return view;
};

async function open(page, width, height, place) {
  const label = document.createElement('p'), box = document.createElement('div'), frame = document.createElement('iframe');
  label.textContent = `Ширина ${width} px`; box.className = 'frame';
  frame.title = `Работа при ширине ${width} px`; frame.width = width; frame.height = height;
  const scale = Math.min(1, (place.clientWidth - 2) / width);
  frame.style.transform = `scale(${scale})`; box.style.width = `${width * scale}px`; box.style.height = `${height * scale}px`;
  box.append(frame); place.append(label, box);
  await new Promise((resolve, reject) => {
    frame.addEventListener('load', resolve, { once: true }); frame.addEventListener('error', reject, { once: true });
    frame.src = `${page}?${Date.now()}`;
  });
  await frame.contentDocument.fonts.ready;
  const view = inspector(frame, width); await view.settle();
  return view;
}

/** checks: [{ name, width, run(view) }]. Проверка бросает Error с объяснением, если условие не выполнено. */
export async function checkLayout({ title, page = 'index.html', height = 760, checks }) {
  const css = document.createElement('style'); css.textContent = style; document.head.append(css);
  document.body.innerHTML = `<h1></h1><p id="summary" role="status">Измеряю…</p><button type="button">Проверить ещё раз</button><ul></ul><h2>Что измерялось</h2><div id="frames"></div>`;
  document.querySelector('h1').textContent = title; document.title = `Проверка · ${title}`;
  document.querySelector('button').addEventListener('click', () => location.reload());
  const list = document.querySelector('ul'), frames = document.querySelector('#frames'), views = new Map();
  let failed = 0;
  for (const check of checks) {
    let message = '';
    try {
      if (!views.has(check.width)) views.set(check.width, await open(page, check.width, height, frames));
      await check.run(views.get(check.width));
    } catch (error) { message = error.message; failed++; }
    const item = document.createElement('li'), heading = document.createElement('strong');
    item.className = message ? 'failed' : 'passed'; heading.textContent = `${message ? '✗' : '✓'} ${check.name} · ${check.width} px`; item.append(heading);
    if (message) { const text = document.createElement('p'); text.textContent = message; item.append(text); }
    list.append(item);
  }
  document.querySelector('#summary').textContent = failed ? `Осталось исправить: ${failed} из ${checks.length}. Сохраните CSS и нажмите «Проверить ещё раз».` : `Все проверки пройдены: ${checks.length}.`;
  document.documentElement.dataset.result = failed ? 'failed' : 'passed';
}
