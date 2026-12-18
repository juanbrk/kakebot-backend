import { FirestoreTimestamp } from "./timestamp.types";

/** Default cap of members per family (decision D5). */
export const DEFAULT_MEMBER_LIMIT = 2;

/** A document of the `families` collection. */
export interface Family {
  id?: string;
  name: string;
  ownerUserId: string;
  memberLimit: number;
  createdAt: FirestoreTimestamp;
}

/**
 * Ownership fields every business document carries. Optional because documents
 * written before the family migration lack them.
 */
export interface FamilyOwnedFields {
  /** Family that owns the record (`families/{familyId}`). */
  familyId?: string;
  /** User that created the record (`users/{userId}`). */
  createdByUserId?: string;
}
