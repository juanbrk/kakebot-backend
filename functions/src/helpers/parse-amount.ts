import { normalizeUserText } from "./wizard";
import { parseArgentineAmount } from "../shared/helpers/parse-amount";

const AMOUNT_PATTERN =
  /([\d]+(?:\.[\d]{3})*,[\d]+|[\d]+[.,][\d]+|[\d]+)/;
export const AMOUNT_AT_END =
  new RegExp(`^(.+?)\\s+${AMOUNT_PATTERN.source}$`);
export const AMOUNT_AT_START =
  new RegExp(`^${AMOUNT_PATTERN.source}\\s+(.+)$`);

export function parseExpenseMessage(
  text: string
): { description: string; amount: number } | null {
  const trimmed = text.trim();

  const amountAtEnd = trimmed.match(AMOUNT_AT_END);
  if (amountAtEnd) {
    const amount = parseArgentineAmount(amountAtEnd[2]);
    if (amount !== null && amount > 0) {
      return { description: normalizeUserText(amountAtEnd[1]), amount };
    }
  }

  const amountAtStart = trimmed.match(AMOUNT_AT_START);
  if (amountAtStart) {
    const amount = parseArgentineAmount(amountAtStart[1]);
    if (amount !== null && amount > 0) {
      return { description: normalizeUserText(amountAtStart[2]), amount };
    }
  }

  return null;
}
