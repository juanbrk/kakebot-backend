import { FirestoreTimestamp } from "./timestamp.types";

/** Currency an income was received in. USD amounts are never converted to ARS. */
export type IncomeCurrency = "ars" | "usd";

/** A document of the `incomes` collection. */
export interface Income {
  id?: string;
  telegramUserId: string;
  amount: number;
  /**
   * Missing on incomes saved before the field existed: read a missing value as "ars".
   * There is no backfill, so every reader normalizes on read.
   */
  currency: IncomeCurrency;
  reason: string;
  date: FirestoreTimestamp;
  createdAt: FirestoreTimestamp;
}
