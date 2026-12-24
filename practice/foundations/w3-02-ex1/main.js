let issues = [
  { id: '1', title: 'Не приходит письмо', status: 'OPEN' },
  { id: '2', title: 'Кнопка «Сохранить» молчит', status: 'DONE' },
  { id: '3', title: 'Письмо уходит дважды', status: 'OPEN' },
  { id: '4', title: 'Проверить доставку', status: 'OPEN' },
];

const form = document.querySelector('#filter');
const summary = document.querySelector('#summary');
const result = document.querySelector('#result');

function render() {
  const data = new FormData(form);
  const status = data.get('status');
  issues = issues.filter(issue => status === 'ALL' || issue.status === status);
  result.textContent = issues.map(issue => issue.title).join(', ');
  // TODO: summary — «Найдено: 2» или «Заявок нет».
  // TODO: поиск по теме без учёта регистра и пробелов по краям.
}

form.addEventListener('submit', () => {
  render();
});

render();
