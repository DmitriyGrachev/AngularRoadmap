const day = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const rules = new Intl.PluralRules('ru');

export function formatDay(iso) {
  return day.format(new Date(iso));
}

/** plural(3, 'заявка', 'заявки', 'заявок') → '3 заявки' */
export function plural(count, one, few, many) {
  return `${count} ${{ one, few }[rules.select(count)] ?? many}`;
}
