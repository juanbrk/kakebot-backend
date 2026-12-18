import { FamilyOwnedFields } from "./family.types";
import { FirestoreTimestamp } from "./timestamp.types";

/** A document of the `usd_sales` collection. */
export interface UsdSale extends FamilyOwnedFields {
  id?: string;
  telegramUserId: string;
  amountUSD: number;
  exchangeRate: number;
  /**
   * Derived (amountUSD × exchangeRate) and persisted, so the monthly weighted
   * average is a division of two column sums, not a reduction with multiplication.
   */
  amountARS: number;
  date: FirestoreTimestamp;
  createdAt: FirestoreTimestamp;
}
