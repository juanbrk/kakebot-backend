import * as admin from "firebase-admin";
import { IncomeCurrency } from "../shared/types/income.types";
import { WriteActor } from "./family.types";

export interface SaveIncomeParams extends WriteActor {
  telegramUserId: string;
  amount: number;
  currency: IncomeCurrency;
  reason: string;
  date?: admin.firestore.Timestamp;
}
