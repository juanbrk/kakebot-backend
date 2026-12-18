import { IncomeCurrency } from "../types/income.types";

/**
 * Reads the currency of a stored income. Incomes saved before the field existed have no
 * `currency` and were all in pesos; there is no backfill, so every reader goes through here.
 *
 * @param {IncomeCurrency | undefined} storedCurrency - `Income.currency` as read from Firestore
 * @return {IncomeCurrency} The income's currency, "ars" when the field is missing
 */
export function readIncomeCurrency(storedCurrency: IncomeCurrency | undefined): IncomeCurrency {
  return storedCurrency ?? "ars";
}
