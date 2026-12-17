import * as admin from "firebase-admin";

export interface BulkExpenseEntry {
  description: string;
  amount: number;
}

export interface SaveExpenseParams {
  telegramUserId: string;
  description: string;
  amount: number;
  date?: admin.firestore.Timestamp;
}
