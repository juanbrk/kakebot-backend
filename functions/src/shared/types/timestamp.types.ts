/**
 * A Firestore Timestamp described by shape only, so the shared package depends on
 * no Firebase SDK: firebase-admin's Timestamp (bot) and the web SDK's Timestamp
 * (frontend) both satisfy it structurally, without casts.
 */
export interface FirestoreTimestamp {
  readonly seconds: number;
  readonly nanoseconds: number;
  toDate(): Date;
  toMillis(): number;
}
