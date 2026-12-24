// Данные заявки. Статус: 'OPEN' или 'DONE'.
let status = 'OPEN';

const statusText = document.querySelector('#status');
const completeButton = document.querySelector('#complete');
// TODO: найдите остальные элементы: #card, #reopen, #comment, #left.

function render() {
  // TODO: покажите статус словами, выключите лишнюю кнопку, отметьте карточку классом done,
  //       сообщите, сколько символов комментария осталось.
  statusText.textContent = status;
}

// Кнопка срабатывает ещё при загрузке страницы. Найдите причину.
completeButton.addEventListener('click', complete());

function complete() {
  status = 'DONE';
}

render();
