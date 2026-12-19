import { OwnershipPatch, PlanOwnershipBackfillParams } from "../types/migration.types";

/** Collections whose documents carry `familyId` and `createdByUserId`. */
export const FAMILY_OWNED_COLLECTIONS = [
  "expenses",
  "incomes",
  "usd_sales",
  "services",
  "service_installments",
  "taxes",
  "tax_installments",
  "credit_cards",
  "card_statements",
  "categories",
  "subcategory_mappings",
] as const;

/** Firestore allows 500 writes per batch; 400 leaves headroom. */
export const MAX_BATCH_SIZE = 400;

/**
 * Decides which ownership fields a document still needs. Fields already present are never
 * overwritten, which is what makes the backfill safe to run any number of times.
 *
 * @param {PlanOwnershipBackfillParams} params - The stored document and the owner to assign
 * @return {OwnershipPatch | null} The fields to write, or null if the document is already complete
 */
export function planOwnershipBackfill({
  documentData,
  familyId,
  createdByUserId,
}: PlanOwnershipBackfillParams): OwnershipPatch | null {
  const patch: OwnershipPatch = {};
  if (!documentData.familyId) {
    patch.familyId = familyId;
  }
  if (!documentData.createdByUserId) {
    patch.createdByUserId = createdByUserId;
  }
  return Object.keys(patch).length === 0 ? null : patch;
}

/**
 * Splits a list into consecutive groups of at most `size` items, preserving order.
 *
 * @param {Array<T>} items - Items to split
 * @param {number} size - Maximum group size, at least 1
 * @return {Array<Array<T>>} The groups; empty when `items` is empty
 */
export function chunkItems<T>(items: T[], size: number): T[][] {
  if (size < 1) {
    throw new Error(`chunk size must be at least 1, got ${size}`);
  }
  const groups: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    groups.push(items.slice(start, start + size));
  }
  return groups;
}
