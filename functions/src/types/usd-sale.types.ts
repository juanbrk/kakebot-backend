import { WriteActor } from "./family.types";

export interface SaveUsdSaleParams extends WriteActor {
  telegramUserId: string;
  amountUSD: number;
  exchangeRate: number;
}
