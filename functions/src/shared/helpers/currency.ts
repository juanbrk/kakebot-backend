const AR_TWO_DECIMALS: Intl.NumberFormatOptions = {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
};

/**
 * Formats a number as ARS currency string using Argentine locale conventions.
 *
 * @param {number} amount - Peso amount to format
 * @return {string} Formatted string, e.g. "$ 238.130,00"
 */
export function formatARS(amount: number): string {
  return "$ " + amount.toLocaleString("es-AR", AR_TWO_DECIMALS);
}

/**
 * Formats a number as USD currency string using Argentine locale conventions.
 *
 * @param {number} amount - Dollar amount to format
 * @return {string} Formatted string, e.g. "U$S 49,47"
 */
export function formatUSD(amount: number): string {
  return "U$S " + amount.toLocaleString("es-AR", AR_TWO_DECIMALS);
}
