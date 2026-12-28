import { Context, Scenes } from "telegraf";
import { ServicePaymentMethod } from "../shared/types/service.types";
import { BulkExpenseEntry } from "./expense.types";
import { IncomeCurrency } from "../shared/types/income.types";
import { PendingFileType, PendingDescEntry, SessionExpenseEntry } from "./index";
import { CreditCardProcessor, UsdPaymentCurrency } from "../shared/types/card.types";
import { Family } from "../shared/types/family.types";
import { KakebotUser } from "../shared/types/user.types";

/**
 * Persistent state for the income wizard, held in `ctx.wizard.state`.
 * Fields are filled progressively across the scene steps.
 */
export interface IncomeWizardState {
  amount?: number;
  reason?: string;
  /** Currency the income was received in; chosen between the amount and reason steps. */
  currency?: IncomeCurrency;
  /** YYYY-MM target month for retroactive (past-month) income registration. */
  reportMonth?: string;
}

/**
 * Persistent state for the USD sale wizard, held in `ctx.wizard.state`.
 * Fields are filled progressively across the scene steps; the sale date is
 * always today, so no date field is carried here.
 */
export interface UsdSaleWizardState {
  amountUSD?: number;
  exchangeRate?: number;
}

/**
 * Persistent state for the tax wizard, held in `ctx.wizard.state`.
 * Covers both full tax creation and installment-only entry paths.
 */
export interface TaxWizardState {
  /** Tax display name, set in step 1 of the creation flow. */
  taxName?: string;
  /** Payment method selected during creation; passed to createTax. */
  paymentMethod?: ServicePaymentMethod;
  /** Firestore ID of the created/selected tax entity. */
  taxId?: string;
  /** Selected month in YYYY-MM format for the installment being registered/edited. */
  selectedMonth?: string;
  /** Installment amount, stored between stepHandleAmount and stepHandleInstallmentDueDay. */
  amount?: number;
  /** Firestore ID of the saved/edited installment. */
  installmentId?: string;
  /** True when entering the scene to edit an existing installment's due day. */
  editDueDay?: boolean;
  /** True when entering the scene to decide whether to keep or delete an existing
   * receipt after unmarking an installment as paid. */
  unpayDecision?: boolean;
  /** GCS URL of the receipt being replaced; the scene deletes the old file
   * after a successful upload when the GCS path differs from the new one. */
  existingReceiptUrl?: string;
}

/**
 * Persistent state for the expense wizard, held in `ctx.wizard.state`.
 * Covers four entry paths: full, partial description, partial amount, and retroactive.
 */
export interface ExpenseWizardState {
  description?: string;
  amount?: number;
  /** YYYY-MM target month for retroactive (past-month) expense registration. */
  reportMonth?: string;
}

/**
 * Persistent state for the bulk expense wizard, held in `ctx.wizard.state`.
 * Always entered with `bulkExpenses` pre-populated by the text handler.
 */
export interface BulkWizardState {
  bulkExpenses?: BulkExpenseEntry[];
}

/** Which file the invoice scene attaches: a service invoice or a payment receipt. */
export type InvoiceFlow = "invoice" | "receipt";

/**
 * Persistent state for the invoice/receipt wizard, held in `ctx.wizard.state`.
 * Handles both flows (invoice and receipt) via the `flow` discriminator.
 * Always entered from the doc-router scene with `pendingFileId` and `pendingFileType` pre-set.
 */
export interface InvoiceWizardState {
  flow: InvoiceFlow;
  pendingFileId: string;
  pendingFileType: PendingFileType;
  serviceId?: string;
  serviceName?: string;
  selectedMonth?: string;
  /** Due day as a string, stored between stepHandleDay and stepHandleAmount. */
  partialDescription?: string;
  isNewService?: boolean;
  /** Months offered by the month picker, cached so guards and reprompts re-render without re-fetching. */
  availableMonths?: string[];
  /** Message id of the one live month picker; taps on any other picker message are stale. */
  monthPickerMessageId?: number;
}

/**
 * Persistent state for the tax-receipt wizard, held in `ctx.wizard.state`.
 * Always entered from the doc-router scene with `pendingFileId` and `pendingFileType` pre-set;
 * `taxId`/`taxName` are filled once the user picks a tax from the first selector.
 */
export interface TaxReceiptWizardState {
  pendingFileId: string;
  pendingFileType: PendingFileType;
  taxId?: string;
  taxName?: string;
}

/**
 * Persistent state for the card-statement-doc wizard, held in `ctx.wizard.state`.
 * Always entered from the doc-router scene with `pendingFileId` and `pendingFileType` pre-set;
 * the scene only picks the card, then hands the file to the card-stmt create flow.
 */
export interface CardStatementDocWizardState {
  pendingFileId: string;
  pendingFileType: PendingFileType;
}

/**
 * Persistent state for the categorize wizard, held in `ctx.wizard.state`.
 * All loop state (pending descriptions, session expenses, message context)
 * is stored here and persisted via the Telegraf session middleware.
 */
export interface CategorizeWizardState {
  /** Remaining expense descriptions to categorize, after the current one. */
  pendingDescs: PendingDescEntry[];
  /** Normalized description key of the expense currently being categorized. */
  currentDesc: string;
  /** Human-readable display name for the current expense description. */
  currentDisplayName: string;
  /** Summed amount of all uncategorized expenses with currentDesc. */
  currentTotalAmount: number;
  /** Current page index of the category keyboard. */
  currentPage: number;
  /** Telegram message ID of the category picker message (for editMessageText). */
  messageId: number;
  /** Telegram chat ID (for editMessageText). */
  chatId: number;
  /** Accumulated results of this categorization session (including skipped items). */
  sessionExpenses: SessionExpenseEntry[];
}

/**
 * Persistent state for the doc-router wizard, held in `ctx.wizard.state`.
 * Bridge scene: captures the uploaded file info and routes to the invoice or receipt flow
 * by entering invoice.scene with pendingFileId/pendingFileType pre-set in InvoiceWizardState.
 */
export interface DocRouterWizardState {
  pendingFileId: string;
  pendingFileType: PendingFileType;
}

/**
 * Persistent state for the service wizard, held in `ctx.wizard.state`.
 * Covers seven entry flows: create, installment, edit_name, edit_amount, edit_day, receipt, invoice.
 */
export interface ServiceWizardState {
  flow?: "create" | "installment" | "edit_name" | "edit_amount" | "edit_day" | "receipt" | "invoice";
  serviceId?: string;
  serviceName?: string;
  installmentId?: string;
  selectedMonth?: string;
  /** Pre-computed list of available months (YYYY-MM) for the month picker. */
  availableMonths?: string[];
  /** Due day (1-31) stored between stepHandleDay and stepHandleAmount. */
  dueDay?: number;
}

/**
 * Persistent state for the card creation wizard, held in `ctx.wizard.state`.
 * Covers the full card creation flow: bank → processor → digits → expiry → confirm.
 */
export interface CardCreateWizardState {
  /** Bank name (user-entered text), e.g. "Galicia", "BBVA". */
  bank?: string;
  /** Last four digits of the card. */
  lastFourDigits?: string;
  /** Card network processor (VISA or MASTERCARD). */
  processor?: CreditCardProcessor;
  /** Card expiry month (1-12). */
  expiryMonth?: number;
  /** Card expiry year (4-digit, e.g. 2028). */
  expiryYear?: number;
}

/**
 * Persistent state for the card statement wizard, held in `ctx.wizard.state`.
 * Covers eight entry flows via the `flow` discriminator: create, pay,
 * edit_ars, edit_usd, edit_day, receipt_ars, receipt_usd, receipt_pdf.
 */
export interface CardStmtWizardState {
  flow: "create" | "pay" | "edit_ars" | "edit_usd" | "edit_day"
      | "receipt_ars" | "receipt_usd" | "receipt_pdf";
  cardId?: string;
  cardLabel?: string;
  statementId?: string;
  /** Statement month in YYYY-MM format. */
  statementMonth?: string;
  /** Currency mix selected during creation. */
  statementCurrency?: "ars" | "usd" | "both";
  /** Peso consumos amount, set during creation. */
  amountARS?: number;
  /** Dollar consumos amount, set during creation. */
  amountUSD?: number;
  /** Statement due day (1-31), set during creation. */
  dueDay?: number;
  /** YYYY-MM months already registered, used to filter the create month picker. */
  existingMonths?: string[];
  /** USD amount of the statement being paid; drives the ARS→USD receipt follow-up. */
  statementAmountUSD?: number;
  /** Currency used to settle the USD portion (payment and edit-USD flows). */
  usdPaymentCurrency?: UsdPaymentCurrency;
  /** Exchange rate (TCV) entered when paying the USD portion in pesos. */
  exchangeRate?: number;
  /** New USD amount pending confirmation in the edit-USD flow. */
  pendingEditUSD?: number;
  /** Whether the statement is already paid (gates the edit-USD currency/TCV sub-flow). */
  isPaid?: boolean;
  /** Generic pending edit value (ARS amount or due day) awaiting confirmation. */
  pendingEditValue?: number;
  /**
   * File_id of a statement PDF already sent by the user, carried in from the
   * card-statement-doc scene. When present the create flow attaches it on confirm
   * instead of asking for it. Always a PDF — the doc-router only offers "Resumen"
   * for documents — so the upload can assume an application/pdf mime type.
   */
  pendingFileId?: string;
}

/**
 * Session object persisted per user by the Telegraf `session()` middleware.
 * Carries the active scene and step cursor under `__scenes`.
 */
export type KakebotWizardSession = Scenes.WizardSession<Scenes.WizardSessionData>;

/**
 * Bot context with scene + wizard capabilities enabled. `authMiddleware` sets `kakebotUser` and
 * `family` before any scene or handler runs, so downstream code can rely on both.
 */
export interface KakebotContext extends Context {
  session: KakebotWizardSession;
  scene: Scenes.SceneContextScene<KakebotContext, Scenes.WizardSessionData>;
  wizard: Scenes.WizardContextWizard<KakebotContext>;
  kakebotUser: KakebotUser;
  family: Family;
}
