import { Family } from "../shared/types/family.types";
import { getDb } from "./db";

const FAMILIES_COLLECTION = "families";

/**
 * Reads a family by its document ID.
 *
 * @param {string} familyId - ID of the `families` document
 * @return {Promise<Family | null>} The family, or null if it does not exist
 */
export async function getFamilyById(familyId: string): Promise<Family | null> {
  const snapshot = await getDb().collection(FAMILIES_COLLECTION).doc(familyId).get();
  if (!snapshot.exists) {
    return null;
  }
  return { ...(snapshot.data() as Family), id: snapshot.id };
}
