import * as admin from "firebase-admin";
import { DEFAULT_MEMBER_LIMIT, Family } from "../shared/types/family.types";
import { KakebotUser } from "../shared/types/user.types";
import { CreateUserWithFamilyParams, CreateUserWithFamilyResult } from "../types/user.types";
import { getDb } from "./db";

const USERS_COLLECTION = "users";
const FAMILIES_COLLECTION = "families";

/**
 * Finds the user that owns a Telegram ID.
 *
 * @param {string} telegramUserId - Telegram user ID as a string
 * @return {Promise<KakebotUser | null>} The user, or null if the Telegram ID is unknown
 */
export async function findUserByTelegramId(telegramUserId: string): Promise<KakebotUser | null> {
  const snapshot = await getDb()
    .collection(USERS_COLLECTION)
    .where("telegramUserId", "==", telegramUserId)
    .limit(1)
    .get();
  if (snapshot.empty) {
    return null;
  }
  const [userDoc] = snapshot.docs;
  return { ...(userDoc.data() as KakebotUser), id: userDoc.id };
}

/**
 * Creates a user and its family of one in a single transaction. If the Telegram ID
 * already has a user, nothing is written and the existing user and family are returned.
 *
 * @param {CreateUserWithFamilyParams} params - Telegram ID and display name of the new user
 * @return {Promise<CreateUserWithFamilyResult>} The user, its family and whether they were just created
 */
export async function createUserWithFamilyOfOne({
  telegramUserId,
  displayName,
}: CreateUserWithFamilyParams): Promise<CreateUserWithFamilyResult> {
  const db = getDb();
  return db.runTransaction(async (transaction) => {
    const existingQuery = db.collection(USERS_COLLECTION).where("telegramUserId", "==", telegramUserId).limit(1);
    const existingSnapshot = await transaction.get(existingQuery);

    if (!existingSnapshot.empty) {
      const [userDoc] = existingSnapshot.docs;
      const existingUser = { ...(userDoc.data() as KakebotUser), id: userDoc.id };
      const familySnapshot = await transaction.get(db.collection(FAMILIES_COLLECTION).doc(existingUser.familyId));
      const existingFamily = { ...(familySnapshot.data() as Family), id: familySnapshot.id };
      return { user: existingUser, family: existingFamily, created: false };
    }

    const now = admin.firestore.Timestamp.now();
    const userRef = db.collection(USERS_COLLECTION).doc();
    const familyRef = db.collection(FAMILIES_COLLECTION).doc();

    const family: Family = {
      name: `Familia de ${displayName}`,
      ownerUserId: userRef.id,
      memberLimit: DEFAULT_MEMBER_LIMIT,
      createdAt: now,
    };
    const user: KakebotUser = {
      telegramUserId,
      displayName,
      familyId: familyRef.id,
      createdAt: now,
    };
    transaction.set(familyRef, family);
    transaction.set(userRef, user);

    return {
      user: { ...user, id: userRef.id },
      family: { ...family, id: familyRef.id },
      created: true,
    };
  });
}
