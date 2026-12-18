import { FamilyOwnedFields } from "./family.types";
import { FirestoreTimestamp } from "./timestamp.types";

/** Currency an income was received in. USD amounts are never converted to ARS. */
export type IncomeCurrency = "ars" | "usd";

/** A document of the `incomes` collection. */
export interface Income extends FamilyOwnedFields {
  id?: string;
  telegramUserId: string;
  amount: number;
  /**
   * Missing on incomes saved before the field existed, and there is no backfill.
   * Read it through `readIncomeCurrency` (`shared/helpers/income-currency.ts`), never directly.
   */
  currency?: IncomeCurrency;
  reason: string;
  date: FirestoreTimestamp;
  createdAt: FirestoreTimestamp;
}
