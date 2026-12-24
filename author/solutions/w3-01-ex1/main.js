const LABELS = { OPEN: 'Открыта', DONE: 'Закрыта' };
let status = 'OPEN';

const card = document.querySelector('#card');
const statusText = document.querySelector('#status');
const completeButton = document.querySelector('#complete');
const reopenButton = document.querySelector('#reopen');
const comment = document.querySelector('#comment');
const left = document.querySelector('#left');

function render() {
  const done = status === 'DONE', rest = comment.maxLength - comment.value.length;
  statusText.textContent = LABELS[status];
  card.classList.toggle('done', done);
  completeButton.disabled = done;
  reopenButton.disabled = !done;
  left.textContent = `Осталось символов: ${rest}`;
  left.classList.toggle('warning', rest <= 10);
}

function setStatus(next) {
  status = next;
  render();
}

completeButton.addEventListener('click', () => setStatus('DONE'));
reopenButton.addEventListener('click', () => setStatus('OPEN'));
comment.addEventListener('input', render);

render();
