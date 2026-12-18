import { FamilyOwnedFields } from "./family.types";
import { FirestoreTimestamp } from "./timestamp.types";

/** How a service or tax gets paid. */
export type ServicePaymentMethod = "credit_card" | "auto_debit" | "manual";

/** A document of the `services` collection. */
export interface Service extends FamilyOwnedFields {
  id?: string;
  telegramUserId: string;
  name: string;
  normalizedName: string;
  createdAt: FirestoreTimestamp;
  paymentMethod?: ServicePaymentMethod;
}

/** A document of the `service_installments` collection: one service bill for one month. */
export interface ServiceInstallment extends FamilyOwnedFields {
  id?: string;
  telegramUserId: string;
  serviceId: string;
  serviceName: string;
  amount: number;
  dueDate: FirestoreTimestamp;
  /** Month in "YYYY-MM" format. */
  dueMonth: string;
  isPaid: boolean;
  paidAt?: FirestoreTimestamp;
  receiptUrl?: string;
  invoiceUrl?: string;
  createdAt: FirestoreTimestamp;
}
