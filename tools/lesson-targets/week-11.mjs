import { need, ok, same, tick } from './define.mjs';
import { component, emitted, members, render } from './render.mjs';

/** What the person sees in the issue form. */
const fields = view => ({ title: view.find('#title').value, description: view.find('#description').value, priority: view.find('#priority').value });
const EMPTY = { title: '', description: '', priority: 'MEDIUM' };

export const week11 = {
  'w11-01-ex1': component({
    start: async solution => {
      need(solution, 'IssueForm'); const view = await render(solution.IssueForm);
      same(view.texts('#priority option'), ['Низкая', 'Обычная', 'Высокая'], 'Варианты важности берутся из PRIORITIES.');
      same([fields(view), view.find('#another').checked, view.text('.count'), view.all('.unsaved').length], [EMPTY, false, '0 из 2000', 0], 'Начальные значения: пустые строки, важность «Обычная», флажок снят. Менять ещё нечего, предупреждения нет.');
    },
    emit: async solution => {
      const view = await render(solution.IssueForm), saved = emitted(view, 'saved');
      await view.type('#title', '  Не открывается письмо '); await view.type('#description', 'Ошибка.\n'); await view.type('#priority', 'HIGH');
      same([view.text('.count'), view.all('.unsaved').length], ['8 из 2000', 1], 'Счётчик следит за набором, предупреждение появилось.');
      await view.click('button[type=submit]');
      same(saved, [{ title: 'Не открывается письмо', description: 'Ошибка.\n', priority: 'HIGH' }], 'saved отдаёт данные для сервера: три поля, у названия нет пробелов по краям, описание не тронуто.');
    },
    after: async solution => {
      const view = await render(solution.IssueForm), saved = emitted(view, 'saved');
      await view.type('#title', 'Первая'); await view.type('#description', 'Текст'); await view.type('#priority', 'LOW'); await view.click('button[type=submit]');
      same([fields(view), view.text('.count'), view.all('.unsaved').length], [EMPTY, '0 из 2000', 0], 'После отправки форма снова начальная, несохранённого нет.');
      await view.type('#title', 'Вторая'); await view.type('#priority', 'HIGH'); await view.type('#another', true); await view.click('button[type=submit]');
      same([fields(view), view.find('#another').checked, view.all('.unsaved').length], [{ ...EMPTY, priority: 'HIGH' }, true, 0], '«Создать ещё одну» оставляет важность и флажок, остальное очищает.');
      await view.click('button[type=submit]'); same(saved.at(-1), { title: '', description: '', priority: 'HIGH' }, 'После очистки в форме строки, а не null: nonNullable.');
    },
    clear: async solution => {
      const view = await render(solution.IssueForm), saved = emitted(view, 'saved');
      await view.type('#title', 'Черновик'); await view.type('#priority', 'HIGH'); await view.type('#another', true); await view.click('.clear');
      same([fields(view), view.find('#another').checked, view.all('.unsaved').length, saved.length], [EMPTY, false, 0, 0], '«Очистить» возвращает начальные значения и ничего не отправляет.');
    },
    fill: async solution => {
      const view = await render(solution.IssueForm); members(view.component, 'fill');
      await view.type('#description', 'Моё'); view.component.fill({ title: 'Из кода', priority: 'LOW' }); await view.stable();
      same(fields(view), { title: 'Из кода', description: 'Моё', priority: 'LOW' }, 'fill меняет только переданные поля.');
      const other = await render(solution.IssueForm); other.component.fill({ description: 'Заполнил код' }); await other.stable();
      same([other.text('.count'), other.all('.unsaved').length], ['12 из 2000', 0], 'Поле заполнил код, а не человек: предупреждать не о чем, но счётчик обязан это заметить. Значение формы — не signal, нужен toSignal(valueChanges).');
    },
  }, 'issue-form.ts'),
};
