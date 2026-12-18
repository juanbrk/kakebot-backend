import { FamilyOwnedFields } from "./family.types";
import { ServicePaymentMethod } from "./service.types";
import { FirestoreTimestamp } from "./timestamp.types";

/** A document of the `taxes` collection. */
export interface Tax extends FamilyOwnedFields {
  id?: string;
  telegramUserId: string;
  name: string;
  normalizedName: string;
  paymentMethod?: ServicePaymentMethod;
  createdAt: FirestoreTimestamp;
}

/** A document of the `tax_installments` collection: one tax payment for one month. */
export interface TaxInstallment extends FamilyOwnedFields {
  id?: string;
  telegramUserId: string;
  taxId: string;
  taxName: string;
  amount: number;
  dueDate: FirestoreTimestamp;
  /** Month in "YYYY-MM" format. */
  dueMonth: string;
  isPaid: boolean;
  paidAt?: FirestoreTimestamp;
  receiptUrl?: string;
  createdAt: FirestoreTimestamp;
}
