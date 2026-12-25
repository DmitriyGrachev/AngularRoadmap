// Готовый файл: закупка, которую правят.

/** Строка, которую сервер уже знает. */
export interface Item { readonly id: string; readonly name: string; readonly quantity: number; readonly price: number }
export interface Purchase { readonly title: string; readonly items: readonly Item[] }

/** То, что отправляют на сервер. У новой строки номера ещё нет. */
export interface ItemDraft { readonly id: string | null; readonly name: string; readonly quantity: number; readonly price: number }
export interface PurchaseDraft { readonly title: string; readonly items: readonly ItemDraft[] }

/** Дороже — только с согласованием. */
export const LIMIT = 100_000;

export const PURCHASE: Purchase = {
  title: 'Рабочее место для Анны',
  items: [
    { id: 'i-1', name: 'Монитор', quantity: 2, price: 18_900 },
    { id: 'i-2', name: 'Кабель', quantity: 2, price: 650 },
    { id: 'i-3', name: 'Мышь', quantity: 1, price: 1_200 },
  ],
};
