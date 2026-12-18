/** Who a new record belongs to and who created it; stored on every create next to `telegramUserId`. */
export interface WriteActor {
  familyId: string;
  createdByUserId: string;
}
