const issues = [
  { id: '1', title: 'Не приходит письмо', status: 'OPEN' },
  { id: '2', title: 'Кнопка «Сохранить» молчит', status: 'DONE' },
  { id: '3', title: 'Письмо уходит дважды', status: 'OPEN' },
  { id: '4', title: 'Проверить доставку', status: 'OPEN' },
];

const form = document.querySelector('#filters');
const summary = document.querySelector('#summary');
const result = document.querySelector('#result');

function render() {
  const data = new FormData(form);
  const status = data.get('status'), query = data.get('q').trim().toLowerCase();
  const visible = issues.filter(issue =>
    (status === 'ALL' || issue.status === status) && issue.title.toLowerCase().includes(query));
  summary.textContent = visible.length === 0 ? 'Заявок нет' : `Найдено: ${visible.length}`;
  result.textContent = visible.map(issue => issue.title).join(', ');
}

form.addEventListener('submit', event => {
  event.preventDefault();
  render();
});

render();
