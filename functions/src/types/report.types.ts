import { Context } from "telegraf";
import { FirestoreTimestamp } from "../shared/types/timestamp.types";

export interface MonthlyReport {
  detail: string;
  balance: string;
}

export interface ShowMonthSelectorParams {
  ctx: Context;
  year: string;
  allPastMonths: string[];
  page: number;
}

export interface BuildReportMonthListKeyboardParams {
  yearMonths: string[];
  year: string;
  page: number;
  backCallback: string;
}

/**
 * Minimal installment shape needed to classify an entity by payment status.
 * Both ServiceInstallment and TaxInstallment satisfy it structurally.
 */
export interface StatusInstallment {
  amount: number;
  dueDate: FirestoreTimestamp;
  isPaid: boolean;
}

/**
 * A named entity paired with its installment for the reported month,
 * or null when no installment exists for that month.
 */
export interface StatusReportEntry {
  name: string;
  installment: StatusInstallment | null;
}

/**
 * Parameters for buildStatusReportText.
 */
export interface BuildStatusReportTextParams {
  title: string;
  entries: StatusReportEntry[];
}
