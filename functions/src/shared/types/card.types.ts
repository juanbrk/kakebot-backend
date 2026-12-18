import { FamilyOwnedFields } from "./family.types";
import { FirestoreTimestamp } from "./timestamp.types";

export type CreditCardProcessor = "VISA" | "MASTERCARD";

/** Currency the USD part of a card statement was paid with. */
export type UsdPaymentCurrency = "usd" | "ars";

/** A document of the `credit_cards` collection. */
export interface CreditCard extends FamilyOwnedFields {
  id?: string;
  telegramUserId: string;
  lastFourDigits: string;
  bank: string;
  processor: CreditCardProcessor;
  expiryMonth: number;
  expiryYear: number;
  createdAt: FirestoreTimestamp;
}

/** A document of the `card_statements` collection: one card's statement for one month. */
export interface CardStatement extends FamilyOwnedFields {
  id?: string;
  cardId: string;
  telegramUserId: string;
  /** Month in "YYYY-MM" format. */
  month: string;
  amountARS: number;
  amountUSD: number;
  dueDate: FirestoreTimestamp;
  isPaid: boolean;
  paidAt?: FirestoreTimestamp;
  receiptUrl?: string;
  receiptUrlARS?: string;
  receiptUrlUSD?: string;
  exchangeRate?: number;
  usdPaymentCurrency?: UsdPaymentCurrency;
  createdAt: FirestoreTimestamp;
}
