import { ServicePaymentMethod } from "../shared/types/service.types";
import { TaxInstallment } from "../shared/types/tax.types";
import { WriteActor } from "./family.types";

/**
 * Parameters for createTax.
 */
export interface CreateTaxParams extends WriteActor {
  telegramUserId: string;
  name: string;
  paymentMethod?: ServicePaymentMethod;
}

/**
 * Parameters for updateTaxPaymentMethod.
 * Set paymentMethod to undefined to remove it.
 */
export interface UpdateTaxPaymentMethodParams {
  taxId: string;
  paymentMethod?: ServicePaymentMethod;
}

/**
 * Parameters for saving a tax installment.
 */
export interface SaveTaxInstallmentParams extends WriteActor {
  telegramUserId: string;
  taxId: string;
  taxName: string;
  amount: number;
  dueDate: Date;
  dueMonth: string;
}

/**
 * Parameters for buildTaxInstallmentDetailKeyboard.
 */
export interface BuildTaxInstallmentDetailKeyboardParams {
  installmentId: string;
  isPaid: boolean;
  hasReceipt: boolean;
  taxId: string;
  dueMonth: string;
}

/**
 * Parameters for buildTaxInstallmentHistoryKeyboard.
 */
export interface BuildTaxInstallmentHistoryKeyboardParams {
  installments: TaxInstallment[];
  year: string;
  page: number;
  taxId: string;
  backCallback: string;
  backLabel: string;
}

/**
 * Parameters for buildTaxActionKeyboard.
 */
export interface BuildTaxActionKeyboardParams {
  taxId: string;
  paymentMethod?: ServicePaymentMethod;
  /** Current-month installment id, present only when it exists and is unpaid. */
  payableInstallmentId?: string;
}
