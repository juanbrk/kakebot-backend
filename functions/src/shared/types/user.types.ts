import { FirestoreTimestamp } from "./timestamp.types";

/** A document of the `users` collection. The document ID is KakeBot's own, not the Telegram ID. */
export interface KakebotUser {
  id?: string;
  telegramUserId: string;
  displayName: string;
  familyId: string;
  /** Firebase Auth uid of the linked web account; set when the user links via `/vincular`. */
  authUid?: string;
  createdAt: FirestoreTimestamp;
}
