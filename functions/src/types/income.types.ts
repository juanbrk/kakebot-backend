import * as admin from "firebase-admin";
import { IncomeCurrency } from "../shared/types/income.types";

export interface SaveIncomeParams {
  telegramUserId: string;
  amount: number;
  currency: IncomeCurrency;
  reason: string;
  date?: admin.firestore.Timestamp;
}
