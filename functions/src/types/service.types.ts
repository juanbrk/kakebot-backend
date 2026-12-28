import { ServiceInstallment } from "../shared/types/service.types";
import { WriteActor } from "./family.types";

/**
 * Parameters for createService.
 */
export interface CreateServiceParams extends WriteActor {
  telegramUserId: string;
  name: string;
}

/**
 * Parameters for saving a service installment.
 */
export interface SaveInstallmentParams extends WriteActor {
  telegramUserId: string;
  serviceId: string;
  serviceName: string;
  amount: number;
  dueDate: Date;
  dueMonth: string;
}

/**
 * Parameters for buildInstallmentListKeyboard.
 */
export interface BuildInstallmentListKeyboardParams {
  installments: ServiceInstallment[];
  year: string;
  page: number;
  serviceId: string;
  backCallback: string;
  backLabel: string;
}

/**
 * Parameters for buildInstallmentDetailKeyboard.
 */
export interface BuildInstallmentDetailKeyboardParams {
  installmentId: string;
  isPaid: boolean;
  hasReceipt: boolean;
  hasInvoice: boolean;
  backCallback?: string;
  backLabel?: string;
}
