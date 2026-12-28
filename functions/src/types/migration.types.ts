import { FamilyOwnedFields } from "../shared/types/family.types";

/** Ownership fields a document is missing; only the absent ones are present. */
export type OwnershipPatch = FamilyOwnedFields;

/** Input of `planOwnershipBackfill`. */
export interface PlanOwnershipBackfillParams {
  /** The document as stored in Firestore. */
  documentData: FamilyOwnedFields;
  familyId: string;
  createdByUserId: string;
}
