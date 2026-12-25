import { browserSuite } from '../browser/playwright.mjs';
import { target } from './define.mjs';

export const week19 = {
  'w19-01-ex1': target({
    ...browserSuite({
      application: 'w18-workshop-ex1', spec: 'tracker.spec.ts', minimum: 7,
      broken: {
        return: ['после входа открывается то, что было в ссылке. Сейчас отбор из неё теряется.', 'main.js', 'navigateByUrl(this.returnUrl() ?? "/"', 'navigateByUrl(this.returnUrl()?.split("?")[0] ?? "/"'],
        list: ['созданная заявка первая в списке, который уже открывали. Сейчас там прежний список.', 'main.js', 'if (saved && Date.now() - saved.at < this.options.fresh)', 'if (saved && !silent)'],
        live: ['чужая правка появляется в открытом списке сама. Сейчас страница событий не слышит.', 'main.js', 'new EventSource(url)', 'new EventSource(url + "-old")'],
        session: ['после пароля сохранение продолжается само. Сейчас повтор уходит с меткой прежнего входа, и сервер отказывает.', 'main.js', 'setHeaders: { "X-XSRF-TOKEN": fresh }', 'setHeaders: {}'],
        modal: ['из окна входа не выйти клавишей Tab. Сейчас окно лишь нарисовано поверх страницы.', 'main.js', 'box.showModal()', 'box.show()'],
        covered: ['на телефоне кнопку «Создать» можно нажать. Сейчас её закрывает строка о соединении.', 'styles.css', null, '@media (max-width: 480px) { .live { position: fixed; inset: auto 0 0; padding: 44px 16px; border-radius: 0; } }'],
        wide: ['на телефоне форма не ездит вбок. Сейчас поле описания шире экрана.', 'styles.css', null, 'textarea { min-width: 480px; }'],
        closing: ['вкладку с несохранённой правкой браузер не закрывает без вопроса. Сейчас закрывает.', 'main.js', '"beforeunload", function IssueEditor_', '"beforeunload-off", function IssueEditor_'],
        nagging: ['вкладку без правок браузер закрывает молча. Сейчас спрашивает всегда.', 'main.js', 'function IssueEditor_beforeunload_HostBindingHandler($event) {', 'function IssueEditor_beforeunload_HostBindingHandler($event) { $event.preventDefault();'],
      },
    }),
  }, { file: 'tracker.spec.ts', kind: 'project', timeoutMs: 180000 }),
};
