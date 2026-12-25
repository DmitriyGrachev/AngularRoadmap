// Готовый файл: закупка, которую правят.

/** Строка, которую сервер уже знает. */
export interface Item { readonly id: string; readonly name: string; readonly quantity: number; readonly price: number }
export interface Purchase { readonly title: string; readonly items: readonly Item[] }

/** То, что отправляют на сервер. У новой строки номера ещё нет. */
export interface ItemDraft { readonly id: string | null; readonly name: string; readonly quantity: number; readonly price: number }
export interface PurchaseDraft { readonly title: string; readonly items: readonly ItemDraft[] }

/** Дороже — только с согласованием. */
export const LIMIT = 100_000;
