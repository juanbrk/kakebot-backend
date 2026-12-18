import { FamilyOwnedFields } from "./family.types";
import { FirestoreTimestamp } from "./timestamp.types";

/** A document of the `expenses` collection. */
export interface Expense extends FamilyOwnedFields {
  id?: string;
  telegramUserId: string;
  description: string;
  normalizedDesc: string;
  amount: number;
  categoryId: string | null;
  date: FirestoreTimestamp;
  createdAt: FirestoreTimestamp;
}
