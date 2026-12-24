// Запуск из корня курса: node practice/foundations/w5-02-ex1/examples.ts

type Payment =
  | { kind: 'card'; last4: string }
  | { kind: 'transfer'; bank: string; days: number }
  | { kind: 'cash' };

/** Сюда попадает только необработанный вариант: компилятор потребует, чтобы их не осталось. */
function never(value: never): never {
  throw new Error(`Неизвестный вариант: ${JSON.stringify(value)}`);
}

function describe(payment: Payment): string {
  switch (payment.kind) {
    case 'card': return `карта •${payment.last4}`;
    case 'transfer': return `${payment.bank}, дней: ${payment.days}`;
    case 'cash': return 'наличные';
    default: return never(payment);
  }
}

const payments: Payment[] = [{ kind: 'card', last4: '4242' }, { kind: 'transfer', bank: 'Банк', days: 3 }, { kind: 'cash' }];
for (const payment of payments) console.log(describe(payment));

// Таблица вместо switch: satisfies проверяет полноту, но помнит точные значения.
const SHORT = { card: 'К', transfer: 'П', cash: 'Н' } as const satisfies Record<Payment['kind'], string>;
console.log(payments.map(payment => SHORT[payment.kind]).join(' '));

// filter сужает тип сам, если условие — простая проверка.
const cards = payments.filter(payment => payment.kind === 'card');
console.log(cards[0].last4);

// Данные из чужого места могут нарушить договор: тогда ветка never честно падает.
try {
  describe(JSON.parse('{"kind":"crypto"}'));
} catch (error) {
  console.log(error instanceof Error ? error.message : 'неизвестная ошибка');
}
