
export interface PendingDescEntry {
  normalizedDesc: string;
  displayName: string;
  totalAmount: number;
}

export interface SessionExpenseEntry {
  desc: string;
  displayName: string;
  amount: number;
  categoryName: string;
}

export type PendingFileType = "photo" | "pdf";
export type StatementCurrency = "ars" | "usd" | "both";
