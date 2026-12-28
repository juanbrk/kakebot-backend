import * as admin from "firebase-admin";
import { WriteActor } from "./family.types";

export interface BulkExpenseEntry {
  description: string;
  amount: number;
}

export interface SaveExpenseParams extends WriteActor {
  telegramUserId: string;
  description: string;
  amount: number;
  date?: admin.firestore.Timestamp;
}

/** Input of `saveBulkExpenses`. */
export interface SaveBulkExpensesParams extends WriteActor {
  telegramUserId: string;
  expenses: BulkExpenseEntry[];
}
